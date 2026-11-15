import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { PaymentMethod } from '../../../core/model/sales.model';
import { AuthStore } from '../../../application/state/auth.store';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { saveBlob } from '../../shared/utils/save-blob';
import { OrderChatComponent } from '../../shared/components/order-chat/order-chat.component';
import { LocalizedBolivaresPipe } from '../../shared/pipes/localized-bolivares.pipe';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { safeResource } from '../../../application/safe-resource';

const CONFETTI_COUNT = 28;

/**
 * A fixed spread (no randomness) so the server and the browser draw the same pieces.
 * The index feeds a few coprime multipliers to vary distance, size and delay; colors come from the styles.
 */
const CONFETTI = Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
  angle: Math.round((360 / CONFETTI_COUNT) * index),
  distance: 90 + ((index * 37) % 70),
  size: 6 + ((index * 5) % 6),
  delay: ((index * 53) % 20) * 12,
}));

@Component({
  selector: 'cs-checkout-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslocoPipe, LocalizedCurrencyPipe, LocalizedBolivaresPipe, OrderChatComponent],
  templateUrl: './checkout-confirmation.component.html',
  styleUrl: './checkout-confirmation.component.scss',
})
export class CheckoutConfirmationComponent {
  private readonly checkout = inject(CheckoutRepository);
  private readonly auth = inject(AuthStore);

  constructor() {
    // The customer pays from the bottom of the checkout page; the celebration must start in view.
    inject(ViewportScroller).scrollToPosition([0, 0]);
  }

  public readonly id = input<string>();
  public readonly lang = inject(LanguageService).active;
  public readonly methods = PaymentMethod;
  public readonly confetti = CONFETTI;

  public readonly order = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.checkout.getOrder(params) : of(null)),
  });

  public readonly current = computed(() => this.order.value() ?? null);
  public downloadPdf(): void {
    const order = this.current();
    if (order) {
      this.checkout.downloadOrderPdf(order.id).subscribe((pdf) => saveBlob(pdf, `${order.number}.pdf`));
    }
  }

  /** Only the account that placed the order has a chat; a guest order has none. */
  public readonly canChat = computed(() => {
    const userId = this.current()?.userId;
    return !!userId && userId === this.auth.user()?.id;
  });

  public readonly isContactOrder = computed(
    () => this.current()?.payment?.method === PaymentMethod.Contact,
  );

  public readonly subtitleKey = computed(() => {
    switch (this.current()?.payment?.method) {
      case PaymentMethod.Contact:
        return 'public.confirmation.subtitle_contact';
      case PaymentMethod.PagoMovil:
        return 'public.confirmation.subtitle_pago_movil';
      default:
        return 'public.confirmation.subtitle_paid';
    }
  });
}
