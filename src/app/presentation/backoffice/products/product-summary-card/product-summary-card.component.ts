import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { Product, Variant } from '../../../../core/model/catalog.model';
import { finalPrice, grossPrice } from '../../../../core/model/pricing';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';

@Component({
  selector: 'cs-product-summary-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe, LocalizedCurrencyPipe, LocalizedDatePipe],
  templateUrl: './product-summary-card.component.html',
  styleUrl: './product-summary-card.component.scss',
})
export class ProductSummaryCardComponent {
  public readonly product = input.required<Product>();
  public readonly variants = input.required<Variant[]>();
  public readonly mainImage = input('');

  public readonly back = output<void>();
  public readonly remove = output<void>();

  public readonly lang = inject(LanguageService).active;

  private readonly leadVariant = computed(() => this.variants()[0] ?? null);

  public readonly image = computed(() => this.mainImage() || this.leadVariant()?.image || '');
  public readonly title = computed(() => this.product().name);
  public readonly price = computed(() => {
    const variant = this.leadVariant();
    return variant ? finalPrice(variant) : null;
  });
  public readonly originalPrice = computed(() => {
    const variant = this.leadVariant();
    return variant && variant.discount > 0 ? grossPrice(variant) : null;
  });
  public readonly discount = computed(() => this.leadVariant()?.discount ?? 0);
  public readonly stock = computed(() =>
    this.variants().reduce((acc, variant) => acc + variant.stock, 0),
  );
}
