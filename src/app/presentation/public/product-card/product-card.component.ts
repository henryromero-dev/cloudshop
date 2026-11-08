import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { Product } from '../../../core/model/catalog.model';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';
import { createVariantSelection } from '../../shared/utils/variant-selection';

@Component({
  selector: 'cs-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [LocalizedCurrencyPipe, MatButtonModule, MatButtonToggleModule, MatIconModule, RouterLink, TranslocoPipe],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
})
export class ProductCardComponent {
  private readonly cart = inject(CartStore);
  private readonly notifications = inject(NotificationService);

  public readonly lang = inject(LanguageService).active;

  public readonly product = input.required<Product>();

  private readonly selection = createVariantSelection(this.product);
  public readonly colorOptions = this.selection.colorOptions;
  public readonly selectedColorId = this.selection.selectedColorId;
  public readonly sizeOptions = this.selection.sizeOptions;
  public readonly selectedSizeId = this.selection.selectedSizeId;
  public readonly selectedVariant = this.selection.selectedVariant;
  public readonly image = this.selection.image;
  public readonly price = this.selection.price;
  public readonly originalPrice = this.selection.originalPrice;
  public readonly discount = this.selection.discount;
  public readonly inStock = this.selection.inStock;

  /** The product page opens on the variant picked here, so choosing a color on the card is not lost. */
  public readonly pageParams = computed(() => {
    const variant = this.selectedVariant();
    return variant ? { variant: variant.id } : {};
  });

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
