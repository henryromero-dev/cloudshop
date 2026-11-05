import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { Color, Product, Size } from '../../../core/model/catalog.model';
import { finalPrice, grossPrice } from '../../../core/model/pricing';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';

@Component({
  selector: 'cs-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [LocalizedCurrencyPipe, MatButtonModule, MatButtonToggleModule, MatIconModule, TranslocoPipe],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
})
export class ProductCardComponent {
  private readonly cart = inject(CartStore);
  private readonly notifications = inject(NotificationService);

  public readonly lang = inject(LanguageService).active;

  public readonly product = input.required<Product>();

  private readonly activeVariants = computed(() =>
    this.product().variants.filter((variant) => variant.active),
  );

  public readonly colorOptions = computed(() => {
    const colors = new Map<string, Color>();
    for (const variant of this.activeVariants()) {
      if (variant.color && !colors.has(variant.color.id)) {
        colors.set(variant.color.id, variant.color);
      }
    }
    return [...colors.values()];
  });

  public readonly selectedColorId = linkedSignal<Color[], string | null>({
    source: this.colorOptions,
    computation: (options) => options[0]?.id ?? null,
  });

  private readonly variantsOfColor = computed(() =>
    this.activeVariants().filter(
      (variant) => !this.selectedColorId() || variant.color?.id === this.selectedColorId(),
    ),
  );

  public readonly sizeOptions = computed(() => {
    const sizes = new Map<string, Size>();
    for (const variant of this.variantsOfColor()) {
      if (variant.size && !sizes.has(variant.size.id)) {
        sizes.set(variant.size.id, variant.size);
      }
    }
    return [...sizes.values()];
  });

  public readonly selectedSizeId = linkedSignal<Size[], string | null>({
    source: this.sizeOptions,
    computation: (options) => options[0]?.id ?? null,
  });

  public readonly selectedVariant = computed(() => {
    const candidates = this.variantsOfColor();
    return (
      candidates.find((variant) => variant.size?.id === this.selectedSizeId()) ??
      candidates[0] ??
      null
    );
  });

  public readonly image = computed(() => this.selectedVariant()?.image ?? this.product().mainImage);
  public readonly price = computed(() => {
    const variant = this.selectedVariant();
    return variant ? finalPrice(variant) : 0;
  });
  public readonly originalPrice = computed(() => {
    const variant = this.selectedVariant();
    return variant ? grossPrice(variant) : 0;
  });
  public readonly discount = computed(() => this.selectedVariant()?.discount ?? 0);
  public readonly inStock = computed(() => (this.selectedVariant()?.stock ?? 0) > 0);

  public addToCart(): void {
    const variant = this.selectedVariant();
    if (!variant || !this.inStock()) {
      return;
    }
    this.cart.add({
      productId: this.product().id,
      variantId: variant.id,
      name: variant.name,
      image: variant.image,
      unitPrice: this.price(),
      quantity: 1,
    });
    this.notifications.success('public.product.added_to_cart');
  }
}
