import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { Product } from '../../../core/model/catalog.model';
import { WishlistButtonComponent } from '../../shared/components/wishlist-button/wishlist-button.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { createVariantSelection } from '../../shared/utils/variant-selection';
import { CartToastService } from '../cart-toast/cart-toast.service';

const ADDED_FLASH_MS = 1400;

@Component({
  selector: 'cs-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [LocalizedCurrencyPipe, MatButtonModule, MatButtonToggleModule, MatIconModule, RouterLink, StarRatingComponent, TranslocoPipe, WishlistButtonComponent],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.scss',
})
export class ProductCardComponent {
  private readonly cart = inject(CartStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cartToast = inject(CartToastService);

  public readonly lang = inject(LanguageService).active;

  public readonly product = input.required<Product>();
  public readonly justAdded = signal(false);
  private addedTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly clearTimerOnDestroy = this.destroyRef.onDestroy(() => clearTimeout(this.addedTimer));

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
    this.cartToast.show({ name: variant.name, image: variant.image });
    this.flashAdded();
  }

  /** The button confirms the click on its own for a moment, right where the eye already is. */
  private flashAdded(): void {
    clearTimeout(this.addedTimer);
    this.justAdded.set(true);
    this.addedTimer = setTimeout(() => this.justAdded.set(false), ADDED_FLASH_MS);
  }
}
