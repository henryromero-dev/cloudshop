import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { Quote } from '../../../../core/model/checkout';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';

export interface CheckoutSummaryRow {
  line: {
    variantId: string;
    name: string;
    image: string;
    unitPrice: number;
    quantity: number;
  };
  total: number;
}

@Component({
  selector: 'cs-checkout-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    LocalizedCurrencyPipe,
  ],
  templateUrl: './checkout-summary.component.html',
  styleUrl: './checkout-summary.component.scss',
})
export class CheckoutSummaryComponent {
  public readonly rows = input.required<readonly CheckoutSummaryRow[]>();
  public readonly summary = input.required<Quote | null>();
  public readonly quoteErrorKey = input<string | null>(null);
  public readonly lang = input.required<string>();
  public readonly promoInput = input.required<FormControl<string>>();
  public readonly appliedPromoCode = input<string | null>(null);
  public readonly autoAppliedFromLink = input(false);
  public readonly canApplyPromo = input(false);
  public readonly promoErrorKey = input<string | null>(null);
  public readonly isFreeShipping = input(false);
  public readonly freeShippingThreshold = input(0);
  public readonly freeShippingRemaining = input(0);

  public readonly removeLine = output<string>();
  public readonly applyPromo = output<void>();
  public readonly removePromo = output<void>();

  public readonly mobileExpanded = signal(false);

  public readonly itemCount = computed(() =>
    this.rows().reduce((sum, row) => sum + row.line.quantity, 0),
  );

  public readonly showShippingProgress = computed(
    () => this.summary() !== null && (this.freeShippingThreshold() > 0 || this.isFreeShipping()),
  );

  public readonly shippingProgressPercent = computed(() => {
    if (this.isFreeShipping()) {
      return 100;
    }
    const threshold = this.freeShippingThreshold();
    const quoted = this.summary();
    if (threshold <= 0 || !quoted) {
      return 0;
    }
    const net = Math.max(0, quoted.itemTotal - quoted.promoDiscount);
    return Math.min(100, Math.round((net / threshold) * 100));
  });

  public toggleMobile(): void {
    this.mobileExpanded.update((open) => !open);
  }
}
