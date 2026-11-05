import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { Product, ProductListFilter } from '../../../../core/model/catalog.model';
import { finalPrice } from '../../../../core/model/pricing';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { ProductRepository } from '../../../../core/ports/product.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { safeResource } from '../../../../application/safe-resource';

interface ProductRow {
  product: Product;
  image: string;
  categories: string;
  stock: number;
  price: number;
}

const EMPTY_FILTER: ProductListFilter = { name: '', brand: '', published: null };

@Component({
  selector: 'cs-products-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, 
    RouterLink,
    MatIconModule,
    TranslocoPipe,
    PaginationComponent,
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
  ],
  templateUrl: './products-list.component.html',
})
export class ProductsListComponent {
  private readonly repository = inject(ProductRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly isDeleting = signal(false);

  public readonly draftName = signal('');
  public readonly draftBrand = signal('');
  public readonly draftPublished = signal<boolean | null>(null);
  private readonly appliedFilter = signal<ProductListFilter>(EMPTY_FILTER);

  public readonly products = safeResource({
    params: () => ({
      request: { page: this.page(), pageSize: this.pageSize() },
      filter: this.appliedFilter(),
    }),
    stream: ({ params }) => this.repository.list(params.request, params.filter),
  });
  public readonly categories = safeResource({ stream: () => this.categoryRepository.listAll() });

  public readonly rows = computed<ProductRow[]>(() => {
    const names = new Map((this.categories.value() ?? []).map((item) => [item.id, item.name]));
    return (this.products.value()?.items ?? []).map((product) => {
      const prices = product.variants.map(finalPrice);
      return {
        product,
        image: product.mainImage || product.variants[0]?.image || '',
        categories: product.categoryIds.map((id) => names.get(id) ?? '').filter(Boolean).join(', '),
        stock: product.variants.reduce((acc, variant) => acc + variant.stock, 0),
        price: prices.length ? Math.min(...prices) : 0,
      };
    });
  });
  public readonly total = computed(() => this.products.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.products.isLoading() || this.isDeleting());

  public updateName(event: Event): void {
    this.draftName.set((event.target as HTMLInputElement).value);
  }

  public updateBrand(event: Event): void {
    this.draftBrand.set((event.target as HTMLInputElement).value);
  }

  public applyFilters(): void {
    this.appliedFilter.set({
      name: this.draftName(),
      brand: this.draftBrand(),
      published: this.draftPublished(),
    });
    this.page.set(1);
  }

  public edit(product: Product): void {
    void this.router.navigate(['/backoffice/product', product.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public remove(product: Product): void {
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.products.delete_title',
        messageKey: 'backoffice.products.delete_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isDeleting.set(true);
          return this.repository.delete(product.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.notifications.success('backoffice.products.deleted');
          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((value) => value - 1);
          } else {
            this.products.reload();
          }
        },
        error: () => this.isDeleting.set(false),
      });
  }
}
