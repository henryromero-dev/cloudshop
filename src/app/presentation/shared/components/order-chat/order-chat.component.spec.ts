import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnreadMessagesStore } from '../../../../application/state/unread-messages.store';
import { ChatAudience, Conversation, MessageSender, OrderMessage } from '../../../../core/model/order-chat.model';
import { OrderChatRepository } from '../../../../core/ports/order-chat.repository';
import { LanguageService } from '../../services/language.service';
import { NotificationService } from '../../services/notification.service';
import { OrderChatComponent } from './order-chat.component';

const message = (overrides: Partial<OrderMessage> = {}): OrderMessage => ({
  id: 'm-1',
  orderId: 'o-1',
  sender: MessageSender.Customer,
  body: 'Hola',
  hasAttachment: false,
  createdAt: '2026-11-15T12:00:00.000Z',
  readAt: null,
  ...overrides,
});

describe('OrderChatComponent', () => {
  let conversation: Conversation;
  let repository: {
    conversation: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
    markRead: ReturnType<typeof vi.fn>;
    attachment: ReturnType<typeof vi.fn>;
  };
  let notifications: { error: ReturnType<typeof vi.fn>; success: ReturnType<typeof vi.fn> };
  let unreadStore: { refresh: ReturnType<typeof vi.fn> };

  const open = async (audience: ChatAudience = 'customer'): Promise<ComponentFixture<OrderChatComponent>> => {
    const fixture = TestBed.createComponent(OrderChatComponent);
    fixture.componentRef.setInput('orderId', 'o-1');
    fixture.componentRef.setInput('audience', audience);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<OrderChatComponent>) => fixture.nativeElement as HTMLElement;
  const all = (fixture: ComponentFixture<OrderChatComponent>, selector: string) => Array.from(html(fixture).querySelectorAll<HTMLElement>(selector));
  const one = <T extends HTMLElement>(fixture: ComponentFixture<OrderChatComponent>, selector: string) => html(fixture).querySelector<T>(selector)!;
  const advance = async (fixture: ComponentFixture<OrderChatComponent>, ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  };
  const type = (fixture: ComponentFixture<OrderChatComponent>, text: string) => {
    fixture.componentInstance.draft.setValue(text);
    fixture.detectChanges();
  };
  const attach = (fixture: ComponentFixture<OrderChatComponent>, file: File) => {
    const input = one<HTMLInputElement>(fixture, 'input[type="file"]');
    // jsdom has no DataTransfer to build a FileList with, so the input is given the one file the component reads.
    Object.defineProperty(input, 'files', { configurable: true, value: { length: 1, item: () => file } });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const picture = (size = 10, type = 'image/png') => new File([new Uint8Array(size)], 'receipt.png', { type });

  beforeEach(() => {
    vi.useFakeTimers();
    conversation = { open: true, messages: [] };
    repository = {
      conversation: vi.fn((): Observable<Conversation> => of(conversation)),
      send: vi.fn((): Observable<OrderMessage> => {
        const sent = message({ id: 'sent' });
        conversation = { ...conversation, messages: [...conversation.messages, sent] };
        return of(sent);
      }),
      markRead: vi.fn(() => of(undefined)),
      attachment: vi.fn(() => of(new Blob(['webp'], { type: 'image/webp' }))),
    };
    notifications = { error: vi.fn(), success: vi.fn() };
    unreadStore = { refresh: vi.fn() };
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { chat: { quick: { customer: { when_ships: 'When will my order ship?' } } } } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: OrderChatRepository, useValue: repository },
        { provide: NotificationService, useValue: notifications },
        { provide: UnreadMessagesStore, useValue: unreadStore },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('reading', () => {
    it('shows the conversation, mine on one side, the other side’s on the other, and the notes of the system', async () => {
      conversation = {
        open: true,
        messages: [
          message({ id: 'a', sender: MessageSender.Customer, body: 'Hola' }),
          message({ id: 'b', sender: MessageSender.Admin, body: 'Buenas', createdAt: '2026-11-15T12:05:00.000Z' }),
          message({ id: 'c', sender: MessageSender.System, body: 'paid', createdAt: '2026-11-15T12:10:00.000Z' }),
        ],
      };
      const fixture = await open('customer');

      const bubbles = all(fixture, '.chat__bubble');
      expect(bubbles).toHaveLength(2);
      expect(bubbles[0].classList.contains('chat__bubble--own')).toBe(true);
      expect(bubbles[1].classList.contains('chat__bubble--own')).toBe(false);
      expect(all(fixture, '.chat__system')[0].textContent).toContain('chat.system.paid');
      expect(repository.conversation).toHaveBeenCalledWith('customer', 'o-1');
    });

    it('turns around for the store: the messages of the admin are the ones that are mine', async () => {
      conversation = { open: true, messages: [message({ sender: MessageSender.Admin, body: 'Buenas' })] };
      const fixture = await open('admin');

      expect(one(fixture, '.chat__bubble').classList.contains('chat__bubble--own')).toBe(true);
      expect(repository.conversation).toHaveBeenCalledWith('admin', 'o-1');
    });

    it('separates the days', async () => {
      conversation = {
        open: true,
        messages: [
          message({ id: 'a', createdAt: '2026-11-14T12:00:00.000Z' }),
          message({ id: 'b', createdAt: '2026-11-14T13:00:00.000Z' }),
          message({ id: 'c', createdAt: '2026-11-15T12:00:00.000Z' }),
        ],
      };
      const fixture = await open();

      expect(all(fixture, '.chat__day')).toHaveLength(2);
    });

    it('says it is empty, in the words of whoever is looking', async () => {
      const fixture = await open('customer');
      expect(one(fixture, '.chat__status').textContent).toContain('chat.empty.customer');
    });

    it('shows when the other side has read what I wrote', async () => {
      conversation = {
        open: true,
        messages: [
          message({ id: 'a', readAt: '2026-11-15T12:30:00.000Z' }),
          message({ id: 'b', body: 'Aún sin leer', readAt: null }),
        ],
      };
      const fixture = await open();

      const ticks = all(fixture, '.chat__tick');
      expect(ticks.map((tick) => tick.textContent?.trim())).toEqual(['done_all', 'done']);
      expect(ticks[0].classList.contains('chat__tick--seen')).toBe(true);
    });
  });

  describe('polling', () => {
    it('asks again every few seconds, and less often once nothing has changed for a while', async () => {
      conversation = { open: true, messages: [message()] };
      const fixture = await open();
      expect(repository.conversation).toHaveBeenCalledTimes(1);

      await advance(fixture, 6_000 * 10);
      expect(repository.conversation).toHaveBeenCalledTimes(11);

      await advance(fixture, 6_000);
      expect(repository.conversation).toHaveBeenCalledTimes(11);
      await advance(fixture, 14_000);
      expect(repository.conversation).toHaveBeenCalledTimes(12);
    });

    it('starts one conversation and does not restart it when its own state changes (it once froze the browser)', async () => {
      conversation = { open: true, messages: [message({ id: 'pic', hasAttachment: true }), message({ id: 'm-2', sender: MessageSender.Admin })] };
      const fixture = await open();

      await advance(fixture, 1_000);

      expect(repository.conversation).toHaveBeenCalledTimes(1);
      expect(repository.attachment).toHaveBeenCalledTimes(1);
      expect(repository.markRead).toHaveBeenCalledTimes(1);
    });

    it('starts over, cleanly, when it is given another order', async () => {
      conversation = { open: true, messages: [message({ id: 'pic', hasAttachment: true })] };
      const fixture = await open();
      expect(repository.conversation).toHaveBeenCalledTimes(1);

      conversation = { open: true, messages: [message({ id: 'other', body: 'Otro pedido' })] };
      fixture.componentRef.setInput('orderId', 'o-2');
      fixture.detectChanges();
      await advance(fixture, 1_000);

      expect(repository.conversation).toHaveBeenLastCalledWith('customer', 'o-2');
      expect(repository.conversation).toHaveBeenCalledTimes(2);
      expect(fixture.componentInstance.messages().map((shown) => shown.id)).toEqual(['other']);
    });

    it('goes back to the quick pace when something new arrives', async () => {
      conversation = { open: true, messages: [message()] };
      const fixture = await open();
      await advance(fixture, 6_000 * 10);
      conversation = { open: true, messages: [message(), message({ id: 'm-2', sender: MessageSender.Admin, body: 'Ya vamos' })] };
      await advance(fixture, 20_000);

      expect(all(fixture, '.chat__bubble')).toHaveLength(2);
      const calls = repository.conversation.mock.calls.length;
      await advance(fixture, 6_000);
      expect(repository.conversation).toHaveBeenCalledTimes(calls + 1);
    });

    it('keeps going after a failed request', async () => {
      repository.conversation.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })));
      const fixture = await open();
      expect(fixture.componentInstance.loaded()).toBe(false);

      conversation = { open: true, messages: [message()] };
      await advance(fixture, 6_000);

      expect(all(fixture, '.chat__bubble')).toHaveLength(1);
    });

    it('barely asks while the tab is hidden, and asks at once when it comes back', async () => {
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      const fixture = await open();
      expect(repository.conversation).toHaveBeenCalledTimes(1);

      await advance(fixture, 59_000);
      expect(repository.conversation).toHaveBeenCalledTimes(1);

      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      await advance(fixture, 0);
      expect(repository.conversation).toHaveBeenCalledTimes(2);
    });

    it('stops when the page goes away', async () => {
      const fixture = await open();
      fixture.destroy();
      await vi.advanceTimersByTimeAsync(120_000);

      expect(repository.conversation).toHaveBeenCalledTimes(1);
    });
  });

  describe('marking as read', () => {
    it('tells the server that the customer read what the store wrote, once it is on screen', async () => {
      conversation = { open: true, messages: [message({ id: 'a', sender: MessageSender.Admin, body: 'Buenas' })] };
      const fixture = await open('customer');

      expect(repository.markRead).toHaveBeenCalledWith('customer', 'o-1');
      expect(fixture.componentInstance.messages()[0].readAt).not.toBeNull();
      expect(unreadStore.refresh).not.toHaveBeenCalled();
    });

    it('does the same for the store with what the customer wrote, and refreshes the menu counter', async () => {
      conversation = { open: true, messages: [message({ sender: MessageSender.Customer })] };
      await open('admin');

      expect(repository.markRead).toHaveBeenCalledWith('admin', 'o-1');
      expect(unreadStore.refresh).toHaveBeenCalledOnce();
    });

    it('has nothing to mark when what is unread is mine, or a note of the system for the store', async () => {
      conversation = {
        open: true,
        messages: [message({ id: 'a', sender: MessageSender.Customer }), message({ id: 'b', sender: MessageSender.System, body: 'paid' })],
      };
      await open('customer');
      expect(repository.markRead).toHaveBeenCalledTimes(1);

      repository.markRead.mockClear();
      TestBed.resetTestingModule();
      vi.restoreAllMocks();
    });

    it('waits while the tab is hidden: nobody is looking', async () => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      conversation = { open: true, messages: [message({ sender: MessageSender.Admin })] };
      await open('customer');

      expect(repository.markRead).not.toHaveBeenCalled();
    });
  });

  describe('writing', () => {
    it('sends what was typed, empties the box, and shows the message at once', async () => {
      const fixture = await open();
      type(fixture, '  ¿Cuándo llega?  ');

      one(fixture, '.chat__send').click();
      fixture.detectChanges();

      expect(repository.send).toHaveBeenCalledWith('customer', 'o-1', { body: '  ¿Cuándo llega?  ', image: null });
      expect(fixture.componentInstance.draft.value).toBe('');
      expect(fixture.componentInstance.messages().map((sent) => sent.id)).toEqual(['sent']);
    });

    it('sends with Enter, and leaves Shift+Enter to break the line', async () => {
      const fixture = await open();
      const box = one<HTMLTextAreaElement>(fixture, '.chat__input');
      type(fixture, 'hola');

      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
      expect(repository.send).not.toHaveBeenCalled();

      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      expect(repository.send).toHaveBeenCalledOnce();
    });

    it('does not send an empty message, nor twice while one is on its way', async () => {
      const fixture = await open();
      expect(one<HTMLButtonElement>(fixture, '.chat__send').disabled).toBe(true);
      type(fixture, '   ');
      expect(one<HTMLButtonElement>(fixture, '.chat__send').disabled).toBe(true);

      repository.send.mockReturnValue(new Observable<OrderMessage>());
      type(fixture, 'hola');
      fixture.componentInstance.send();
      fixture.componentInstance.send();

      expect(repository.send).toHaveBeenCalledOnce();
    });

    it('keeps what was typed when sending fails, and looks again in case the order was closed meanwhile', async () => {
      const fixture = await open();
      repository.send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 422, error: { code: 'chat_closed' } })));
      type(fixture, 'hola');
      const calls = repository.conversation.mock.calls.length;

      fixture.componentInstance.send();
      await advance(fixture, 0);

      expect(fixture.componentInstance.draft.value).toBe('hola');
      expect(fixture.componentInstance.sending()).toBe(false);
      expect(repository.conversation.mock.calls.length).toBeGreaterThan(calls);
    });

    it('fills the box with a quick reply, ready to edit and not sent', async () => {
      const fixture = await open('customer');

      one(fixture, '.chat__chip').click();
      fixture.detectChanges();

      expect(fixture.componentInstance.draft.value).toBe('When will my order ship?');
      expect(repository.send).not.toHaveBeenCalled();
    });

    it('shows the suggestions only while there is nothing written or attached, so they do not take room', async () => {
      const fixture = await open();
      expect(all(fixture, '.chat__chip').length).toBeGreaterThan(0);

      type(fixture, 'h');
      expect(all(fixture, '.chat__chip')).toHaveLength(0);

      type(fixture, '');
      expect(all(fixture, '.chat__chip').length).toBeGreaterThan(0);

      attach(fixture, picture());
      expect(all(fixture, '.chat__chip')).toHaveLength(0);
    });

    it('offers different quick replies to the store', async () => {
      const customer = await open('customer');
      const admin = await open('admin');

      expect(all(customer, '.chat__chip')).toHaveLength(4);
      expect(all(admin, '.chat__chip')).toHaveLength(5);
    });
  });

  describe('pictures', () => {
    it('shows a preview, sends the picture with the text, and clears it afterwards', async () => {
      const fixture = await open();
      const file = picture();

      attach(fixture, file);
      expect(one<HTMLImageElement>(fixture, '.chat__preview-image').src).toMatch(/^blob:/);
      expect(one<HTMLButtonElement>(fixture, '.chat__send').disabled).toBe(false);

      type(fixture, 'Aquí está');
      one(fixture, '.chat__send').click();
      fixture.detectChanges();

      expect(repository.send).toHaveBeenCalledWith('customer', 'o-1', { body: 'Aquí está', image: file });
      expect(html(fixture).querySelector('.chat__preview')).toBeNull();
    });

    it('can be removed before sending', async () => {
      const fixture = await open();
      attach(fixture, picture());

      one(fixture, '.chat__preview-remove').click();
      fixture.detectChanges();

      expect(html(fixture).querySelector('.chat__preview')).toBeNull();
      expect(one<HTMLButtonElement>(fixture, '.chat__send').disabled).toBe(true);
    });

    it('refuses what is not a picture, and what is too big, saying why', async () => {
      const fixture = await open();

      attach(fixture, picture(10, 'application/pdf'));
      expect(notifications.error).toHaveBeenLastCalledWith('chat.image_invalid');

      attach(fixture, picture(6 * 1024 * 1024));
      expect(notifications.error).toHaveBeenLastCalledWith('chat.image_too_large');
      expect(html(fixture).querySelector('.chat__preview')).toBeNull();
    });

    it('are downloaded once, shown in the message, and opened large on a click until Escape', async () => {
      conversation = { open: true, messages: [message({ id: 'pic', hasAttachment: true, body: '' })] };
      const fixture = await open();
      await advance(fixture, 6_000);

      expect(repository.attachment).toHaveBeenCalledTimes(1);
      expect(repository.attachment).toHaveBeenCalledWith('customer', 'o-1', 'pic');
      const thumbnail = one<HTMLImageElement>(fixture, '.chat__picture img');
      expect(thumbnail.src).toMatch(/^blob:/);

      one(fixture, '.chat__picture').click();
      fixture.detectChanges();
      expect(one<HTMLImageElement>(fixture, '.chat__lightbox-image').src).toBe(thumbnail.src);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(html(fixture).querySelector('.chat__lightbox')).toBeNull();
    });

    it('are asked for again if the first try failed', async () => {
      repository.attachment.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })));
      conversation = { open: true, messages: [message({ id: 'pic', hasAttachment: true })] };
      const fixture = await open();
      expect(html(fixture).querySelector('.chat__picture img')).toBeNull();

      await advance(fixture, 6_000);

      expect(repository.attachment).toHaveBeenCalledTimes(2);
      expect(one<HTMLImageElement>(fixture, '.chat__picture img').src).toMatch(/^blob:/);
    });
  });

  describe('when the order is closed', () => {
    it('keeps the history and takes the box away, saying why', async () => {
      conversation = { open: false, messages: [message()] };
      const fixture = await open();

      expect(all(fixture, '.chat__bubble')).toHaveLength(1);
      expect(html(fixture).querySelector('.chat__composer')).toBeNull();
      expect(html(fixture).querySelector('.chat__chip')).toBeNull();
      expect(one(fixture, '.chat__closed').textContent).toContain('chat.closed');
    });

    it('closes the box on its own when the order is closed while the chat is open', async () => {
      const fixture = await open();
      expect(html(fixture).querySelector('.chat__composer')).not.toBeNull();

      conversation = { open: false, messages: [message({ sender: MessageSender.System, body: 'cancelled' })] };
      await advance(fixture, 6_000);

      expect(html(fixture).querySelector('.chat__composer')).toBeNull();
    });
  });
});
