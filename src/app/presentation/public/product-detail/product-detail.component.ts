import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../application/safe-resource';
import { CartStore } from '../../../application/state/cart.store';
import { buildProductStructuredData } from '../../../core/model/product-structured-data';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { ProductRepository } from '../../../core/ports/product.repository';
import { WishlistButtonComponent } from '../../shared/components/wishlist-button/wishlist-button.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { StructuredDataService } from '../../shared/services/structured-data.service';
import { LanguageService } from '../../shared/services/language.service';
import { CartToastService } from '../cart-toast/cart-toast.service';
import { createVariantSelection } from '../../shared/utils/variant-selection';
import { ProductReviewsComponent } from './product-reviews/product-reviews.component';

/** At or below this many units the page says how few are left. */
const LOW_STOCK_LIMIT = 5;

@Component({
  selector: 'cs-product-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    ProductReviewsComponent,
    RouterLink,
    StarRatingComponent,
    TranslocoPipe,
    WishlistButtonComponent,
  ],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent {
  private readonly products = inject(ProductRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly cart = inject(CartStore);
  private readonly cartToast = inject(CartToastService);
  private readonly document = inject(DOCUMENT);
  private readonly structuredData = inject(StructuredDataService);

  public readonly lang = inject(LanguageService).active;

  /** From the route (`/product/:id`). */
  public readonly id = input<string>();
  /** From the query string (`?variant=`): the variant the card had selected, where the choice starts. */
  public readonly variant = input<string>();

  public readonly resource = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.products.getPublishedById(params) : of(null)),
  });
  public readonly product = computed(() => this.resource.value() ?? null);

  private readonly selection = createVariantSelection(this.product, () => this.variant() ?? null);
  public readonly colorOptions = this.selection.colorOptions;
  public readonly selectedColorId = this.selection.selectedColorId;
  public readonly sizeOptions = this.selection.sizeOptions;
  public readonly selectedSizeId = this.selection.selectedSizeId;
  public readonly selectedVariant = this.selection.selectedVariant;
  public readonly image = this.selection.image;
  public readonly price = this.selection.price;
  public readonly originalPrice = this.selection.originalPrice;
  public readonly discount = this.selection.discount;
  public readonly stock = this.selection.stock;
  public readonly inStock = this.selection.inStock;

  public readonly selectedColorName = computed(
    () => this.colorOptions().find((color) => color.id === this.selectedColorId())?.name ?? '',
  );
  public readonly isLowStock = computed(() => this.stock() > 0 && this.stock() <= LOW_STOCK_LIMIT);

  private readonly allCategories = safeResource({ stream: () => this.categoryRepository.listAll() });
  /** The categories this product belongs to, to jump to the shop filtered by one of them. */
  public readonly categories = computed(() => {
    const ids = new Set(this.product()?.categoryIds ?? []);
    return (this.allCategories.value() ?? []).filter((category) => ids.has(category.id));
  });

  constructor() {
    // Search engines get the product with its price and its stars; the block goes when the page does.
    effect(() => {
      const product = this.product();
      this.structuredData.set(
        'product',
        product
          ? buildProductStructuredData({
              product,
              price: this.price(),
              inStock: this.inStock(),
              sku: this.selectedVariant()?.sku ?? '',
              origin: this.document.location.origin,
            })
          : null,
      );
    });
    inject(DestroyRef).onDestroy(() => this.structuredData.set('product', null));
  }

  public addToCart(): void {
    const product = this.product();
    const variant = this.selectedVariant();
    if (!product || !variant || !this.inStock()) {
      return;
    }
    this.cart.add({
      productId: product.id,
      variantId: variant.id,
      name: variant.name,
      image: variant.image,
      unitPrice: this.price(),
      quantity: 1,
    });
    this.cartToast.show({ name: variant.name, image: variant.image });
  }

  public goToReviews(): void {
    this.document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
