import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EMPTY, Subject, catchError, defer, fromEvent, repeat, startWith, switchMap, timer } from 'rxjs';
import {
  ChatAudience,
  MAX_CHAT_IMAGE_BYTES,
  MAX_CHAT_MESSAGE_LENGTH,
  MessageSender,
  OrderMessage,
} from '../../../../core/model/order-chat.model';
import { UnreadMessagesStore } from '../../../../application/state/unread-messages.store';
import { OrderChatRepository } from '../../../../core/ports/order-chat.repository';
import { LanguageService } from '../../services/language.service';
import { NotificationService } from '../../services/notification.service';

const POLL_ACTIVE_MS = 6_000;
const POLL_IDLE_MS = 20_000;
const POLL_HIDDEN_MS = 60_000;
const IDLE_AFTER_POLLS = 10;
const NEAR_BOTTOM_PX = 80;

const QUICK_REPLIES: Record<ChatAudience, readonly string[]> = {
  customer: ['when_ships', 'change_address', 'payment_sent', 'change_items'],
  admin: ['payment_received', 'ask_receipt', 'shipped', 'ask_address', 'thanks'],
};

const dayOf = (iso: string): string => iso.slice(0, 10);

/**
 * The conversation about one order, for the customer (`audience="customer"`) or the store (`audience="admin"`).
 * There is no push from the server: it asks for the thread every few seconds while the page is on screen, less often
 * when nothing is happening, and not at all while the tab is hidden.
 */
@Component({
  selector: 'cs-order-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [ReactiveFormsModule, MatIconModule, TranslocoPipe],
  templateUrl: './order-chat.component.html',
  styleUrl: './order-chat.component.scss',
  host: { '(document:keydown.escape)': 'closeImage()' },
})
export class OrderChatComponent {
  private readonly repository = inject(OrderChatRepository);
  private readonly notifications = inject(NotificationService);
  private readonly unreadStore = inject(UnreadMessagesStore);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly transloco = inject(TranslocoService);

  public readonly orderId = input.required<string>();
  public readonly audience = input.required<ChatAudience>();

  public readonly lang = inject(LanguageService).active;
  public readonly maxLength = MAX_CHAT_MESSAGE_LENGTH;
  public readonly draft = new FormControl('', { nonNullable: true });
  private readonly draftText = toSignal(this.draft.valueChanges, { initialValue: '' });

  public readonly messages = signal<OrderMessage[]>([]);
  public readonly open = signal(true);
  public readonly loaded = signal(false);
  public readonly sending = signal(false);
  public readonly image = signal<File | null>(null);
  public readonly imagePreview = signal<string | null>(null);
  public readonly lightbox = signal<string | null>(null);
  /** Object urls of the pictures already downloaded, by message id. They need the token, so they cannot be plain `<img src>`. */
  public readonly pictures = signal<Record<string, string>>({});

  private readonly thread = viewChild<ElementRef<HTMLElement>>('thread');
  private readonly composer = viewChild<ElementRef<HTMLTextAreaElement>>('composer');
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly nudge = new Subject<void>();
  private requested = new Set<string>();
  private idlePolls = 0;
  private signature = '';
  private marking = false;
  private stickToBottom = true;

  public readonly quickReplies = computed(() => QUICK_REPLIES[this.audience()]);
  /** The suggestions are for starting a message: once something is being written (or attached) they only take room. */
  public readonly showQuickReplies = computed(() => this.open() && this.draftText().trim().length === 0 && this.image() === null);
  public readonly canSend = computed(
    () => this.open() && !this.sending() && (this.draftText().trim().length > 0 || this.image() !== null),
  );

  public readonly rows = computed(() => {
    const mine = this.audience();
    const messages = this.messages();
    return messages.map((message, index) => ({
      message,
      own: message.sender === mine,
      system: message.sender === MessageSender.System,
      newDay: index === 0 || dayOf(messages[index - 1].createdAt) !== dayOf(message.createdAt),
    }));
  });

  constructor() {
    // A new conversation (another order, or the page reused for it) starts clean and is polled from the beginning.
    effect((onCleanup) => {
      const orderId = this.orderId();
      const audience = this.audience();
      // Only the two inputs may restart this. Everything below reads and writes the component's own signals (and the
      // first answer can arrive synchronously), so tracking it would make the effect invalidate itself forever.
      untracked(() => {
        this.reset();

        const subscription = this.nudge
          .pipe(
            startWith(undefined),
            switchMap(() =>
              // defer asks the repository again on every turn, instead of replaying the first answer's observable.
              defer(() => this.repository.conversation(audience, orderId)).pipe(
                catchError(() => EMPTY),
                repeat({ delay: () => timer(this.pollDelay()) }),
              ),
            ),
          )
          .subscribe((conversation) => this.apply(conversation.open, conversation.messages));
        const visibility = fromEvent(this.document, 'visibilitychange').subscribe(() => {
          if (this.document.visibilityState === 'visible') {
            this.nudge.next();
          }
        });
        onCleanup(() => {
          subscription.unsubscribe();
          visibility.unsubscribe();
        });
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.revokePictures();
      this.clearImage();
    });
  }

  public send(): void {
    if (!this.canSend()) {
      return;
    }
    this.sending.set(true);
    this.repository.send(this.audience(), this.orderId(), { body: this.draft.value, image: this.image() }).subscribe({
      next: (message) => {
        this.messages.update((messages) => (messages.some((known) => known.id === message.id) ? messages : [...messages, message]));
        this.draft.reset('');
        this.clearImage();
        this.sending.set(false);
        this.idlePolls = 0;
        this.stickToBottom = true;
        this.scrollToBottom();
        this.nudge.next();
      },
      error: (error: unknown) => {
        this.sending.set(false);
        // The order may have been closed meanwhile: show what is true now instead of leaving a box that cannot send.
        if (error instanceof HttpErrorResponse && error.status === 422) {
          this.nudge.next();
        }
      },
    });
  }

  public onEnter(event: Event): void {
    const key = event as KeyboardEvent;
    if (key.shiftKey || key.isComposing) {
      return;
    }
    key.preventDefault();
    this.send();
  }

  public useQuickReply(id: string): void {
    this.draft.setValue(this.transloco.translate(`chat.quick.${this.audience()}.${id}`));
    this.composer()?.nativeElement.focus();
  }

  public day(iso: string): string {
    return new Intl.DateTimeFormat(this.lang(), { dateStyle: 'medium' }).format(new Date(iso));
  }

  public time(iso: string): string {
    return new Intl.DateTimeFormat(this.lang(), { timeStyle: 'short' }).format(new Date(iso));
  }

  public pick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0) ?? null;
    input.value = '';
    if (file) {
      this.setImage(file);
    }
  }

  public onPaste(event: ClipboardEvent): void {
    const file = Array.from(event.clipboardData?.files ?? []).find((candidate) => candidate.type.startsWith('image/'));
    if (file) {
      event.preventDefault();
      this.setImage(file);
    }
  }

  public clearImage(): void {
    const preview = this.imagePreview();
    if (preview) {
      URL.revokeObjectURL(preview);
    }
    this.image.set(null);
    this.imagePreview.set(null);
  }

  public openImage(url: string): void {
    this.lightbox.set(url);
    afterNextRender(() => this.closeButton()?.nativeElement.focus(), { injector: this.injector });
  }

  public closeImage(): void {
    this.lightbox.set(null);
  }

  public onScroll(): void {
    const element = this.thread()?.nativeElement;
    if (element) {
      this.stickToBottom = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
    }
  }

  private setImage(file: File): void {
    if (!file.type.startsWith('image/')) {
      this.notifications.error('chat.image_invalid');
      return;
    }
    if (file.size > MAX_CHAT_IMAGE_BYTES) {
      this.notifications.error('chat.image_too_large');
      return;
    }
    this.clearImage();
    this.image.set(file);
    this.imagePreview.set(URL.createObjectURL(file));
  }

  private apply(open: boolean, messages: OrderMessage[]): void {
    const signature = messages.map((message) => `${message.id}:${message.readAt ? 1 : 0}`).join('|');
    this.idlePolls = signature === this.signature && open === this.open() ? this.idlePolls + 1 : 0;
    this.signature = signature;

    const last = messages.at(-1);
    this.open.set(open);
    this.messages.set(messages);
    this.loaded.set(true);

    this.loadPictures(messages);
    this.markRead(messages);
    if (this.stickToBottom || last?.sender === this.audience()) {
      this.scrollToBottom();
    }
  }

  /** Marks as read what the other side wrote, once it is actually on screen: the tab is visible. */
  private markRead(messages: OrderMessage[]): void {
    const audience = this.audience();
    const unread = messages.filter(
      (message) =>
        !message.readAt &&
        (audience === 'admin'
          ? message.sender === MessageSender.Customer
          : message.sender === MessageSender.Admin || message.sender === MessageSender.System),
    );
    if (!unread.length || this.marking || this.document.visibilityState !== 'visible') {
      return;
    }
    this.marking = true;
    this.repository.markRead(audience, this.orderId()).subscribe({
      next: () => {
        const readAt = new Date().toISOString();
        const ids = new Set(unread.map((message) => message.id));
        this.messages.update((current) => current.map((message) => (ids.has(message.id) ? { ...message, readAt } : message)));
        this.marking = false;
        if (audience === 'admin') {
          this.unreadStore.refresh();
        }
      },
      error: () => (this.marking = false),
    });
  }

  private loadPictures(messages: OrderMessage[]): void {
    for (const message of messages) {
      if (!message.hasAttachment || this.requested.has(message.id)) {
        continue;
      }
      this.requested.add(message.id);
      this.repository.attachment(this.audience(), this.orderId(), message.id).subscribe({
        next: (blob) => this.pictures.update((known) => ({ ...known, [message.id]: URL.createObjectURL(blob) })),
        error: () => this.requested.delete(message.id),
      });
    }
  }

  private pollDelay(): number {
    if (this.document.visibilityState === 'hidden') {
      return POLL_HIDDEN_MS;
    }
    return this.idlePolls >= IDLE_AFTER_POLLS ? POLL_IDLE_MS : POLL_ACTIVE_MS;
  }

  private scrollToBottom(): void {
    afterNextRender(
      () => {
        const element = this.thread()?.nativeElement;
        if (element) {
          element.scrollTop = element.scrollHeight;
        }
      },
      { injector: this.injector },
    );
  }

  private reset(): void {
    this.revokePictures();
    this.requested = new Set();
    this.idlePolls = 0;
    this.signature = '';
    this.marking = false;
    this.stickToBottom = true;
    this.messages.set([]);
    this.loaded.set(false);
    this.open.set(true);
    this.lightbox.set(null);
  }

  private revokePictures(): void {
    for (const url of Object.values(this.pictures())) {
      URL.revokeObjectURL(url);
    }
    this.pictures.set({});
  }
}
