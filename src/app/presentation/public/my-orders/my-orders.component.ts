import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, of, switchMap, timer } from 'rxjs';
import { safeResource } from '../../../application/safe-resource';
import { isFinal } from '../../../core/model/order-status';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { OrderChatRepository } from '../../../core/ports/order-chat.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { OrderCardComponent } from './order-card/order-card.component';

const UNREAD_POLL_MS = 30_000;

@Component({
  selector: 'cs-my-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    OrderCardComponent,
  ],
  templateUrl: './my-orders.component.html',
  styleUrl: './my-orders.component.scss',
})
export class MyOrdersComponent {
  private readonly checkout = inject(CheckoutRepository);
  private readonly chat = inject(OrderChatRepository);

  public readonly orders = safeResource({ stream: () => this.checkout.listMine() });
  public readonly list = computed(() => this.orders.value() ?? []);
  /** What is still on its way comes first; what is over (delivered or cancelled) goes after. */
  public readonly openOrders = computed(() => this.list().filter((order) => !isFinal(order.status)));
  public readonly pastOrders = computed(() => this.list().filter((order) => isFinal(order.status)));
  /** The titles tell the groups apart; with only one kind of order there is nothing to tell apart. */
  public readonly showGroupTitles = computed(() => this.openOrders().length > 0 && this.pastOrders().length > 0);

  /** Replies from the store not read yet, per order. Asked again every little while, so a reply shows up without reloading. */
  private readonly unread = toSignal(
    timer(0, UNREAD_POLL_MS).pipe(switchMap(() => this.chat.unreadByOrder().pipe(catchError(() => of([]))))),
    { initialValue: [] },
  );
  public readonly unreadByOrder = computed(() => new Map(this.unread().map((entry) => [entry.orderId, entry.count])));
}
