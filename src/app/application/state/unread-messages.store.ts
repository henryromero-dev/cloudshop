import { Injectable, inject, signal } from '@angular/core';
import { OrderChatRepository } from '../../core/ports/order-chat.repository';

/** How many conversations have customer messages the store has not read, for the back office's menu. */
@Injectable({ providedIn: 'root' })
export class UnreadMessagesStore {
  private readonly repository = inject(OrderChatRepository);
  private readonly count = signal(0);

  public readonly threads = this.count.asReadonly();

  /** A failure leaves the last known number: the next refresh corrects it. */
  public refresh(): void {
    this.repository.unreadThreads().subscribe({
      next: (threads) => this.count.set(threads),
      error: () => undefined,
    });
  }
}
