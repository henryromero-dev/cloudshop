import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { PaymentMethod } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { saveBlob } from '../../shared/utils/save-blob';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { safeResource } from '../../../application/safe-resource';

@Component({
  selector: 'cs-checkout-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslocoPipe, LocalizedCurrencyPipe],
  templateUrl: './checkout-confirmation.component.html',
  styleUrl: './checkout-confirmation.component.scss',
})
export class CheckoutConfirmationComponent {
  private readonly checkout = inject(CheckoutRepository);

  public readonly id = input<string>();
  public readonly lang = inject(LanguageService).active;
  public readonly methods = PaymentMethod;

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

  public readonly isContactOrder = computed(
    () => this.current()?.payment?.method === PaymentMethod.Contact,
  );
}
