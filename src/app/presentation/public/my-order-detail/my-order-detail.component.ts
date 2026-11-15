import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../application/safe-resource';
import { AuthStore } from '../../../application/state/auth.store';
import { OrderChatComponent } from '../../shared/components/order-chat/order-chat.component';
import { ORDER_STEPS } from '../../../core/model/order-status';
import { OrderStatus } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { ORDER_STATUS_BADGE } from '../../shared/utils/order-status-badge';
import { saveBlob } from '../../shared/utils/save-blob';
import { scrollToFragment } from '../../shared/utils/scroll-to-fragment';

@Component({
  selector: 'cs-my-order-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    OrderChatComponent,
  ],
  templateUrl: './my-order-detail.component.html',
  styleUrl: './my-order-detail.component.scss',
})
export class MyOrderDetailComponent {
  private readonly checkout = inject(CheckoutRepository);
  private readonly auth = inject(AuthStore);

  public readonly id = input<string>();
  public readonly lang = inject(LanguageService).active;
  public readonly steps = ORDER_STEPS;

  public readonly order = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.checkout.getOrder(params) : of(null)),
  });

  public readonly current = computed(() => this.order.value() ?? null);
  /** Only the account that placed the order has a chat; a guest order has none. */
  public readonly canChat = computed(() => {
    const userId = this.current()?.userId;
    return !!userId && userId === this.auth.user()?.id;
  });
  public readonly badgeClass = computed(() => ORDER_STATUS_BADGE[this.current()?.status ?? OrderStatus.Pending]);
  public readonly isCancelled = computed(() => this.current()?.status === OrderStatus.Cancelled);
  public readonly stepIndex = computed(() => {
    const status = this.current()?.status;
    return ORDER_STEPS.findIndex((step) => step === status);
  });
  public readonly unitCount = computed(
    () => this.current()?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
  );

  constructor() {
    // From the list, "write to the store" lands on the chat instead of the top of the order.
    scrollToFragment('chat', 'order-chat', () => this.canChat());
  }

  public downloadPdf(): void {
    const order = this.current();
    if (order) {
      this.checkout.downloadOrderPdf(order.id).subscribe((pdf) => saveBlob(pdf, `${order.number}.pdf`));
    }
  }
}
