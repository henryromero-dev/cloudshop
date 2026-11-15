import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { EMPTY, catchError, switchMap, timer } from 'rxjs';
import { InboxThread } from '../../core/model/order-chat.model';
import { Page } from '../../core/model/page.model';
import { OrderChatRepository } from '../../core/ports/order-chat.repository';
import { UnreadMessagesStore } from './unread-messages.store';

const POLL_MS = 30_000;

/**
 * The conversations with customers, most recently active first, refreshing themselves so a new message shows up
 * without reloading. One per screen that lists them: provide it in the component, so it stops with the screen.
 */
@Injectable()
export class InboxFeed {
  private readonly repository = inject(OrderChatRepository);
  private readonly unread = inject(UnreadMessagesStore);

  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly loading = signal(true);
  private readonly result = signal<Page<InboxThread> | null>(null);

  public readonly threads = computed(() => this.result()?.items ?? []);
  public readonly total = computed(() => this.result()?.total ?? 0);

  constructor() {
    effect((onCleanup) => {
      const request = { page: this.page(), pageSize: this.pageSize() };
      // Only the page and its size may restart this; what the answer does to the feed's own signals must not.
      untracked(() => {
        this.loading.set(true);
        const subscription = timer(0, POLL_MS)
          .pipe(switchMap(() => this.repository.inbox(request).pipe(catchError(() => EMPTY))))
          .subscribe((page) => {
            this.result.set(page);
            this.loading.set(false);
            this.unread.refresh();
          });
        onCleanup(() => subscription.unsubscribe());
      });
    });
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }
}
