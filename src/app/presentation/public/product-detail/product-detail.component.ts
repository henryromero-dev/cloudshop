import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../application/safe-resource';
import { CartStore } from '../../../application/state/cart.store';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { ProductRepository } from '../../../core/ports/product.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';
import { createVariantSelection } from '../../shared/utils/variant-selection';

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
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent {
  private readonly products = inject(ProductRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly cart = inject(CartStore);
  private readonly notifications = inject(NotificationService);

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
    this.notifications.success('public.product.added_to_cart');
  }
}
