import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { DEFAULT_SHOP_FILTER, ShopStore } from '../../../application/state/shop.store';
import { ShopFilter, ShopOrderBy } from '../../../core/model/catalog.model';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { InViewDirective } from '../../shared/directives/in-view.directive';
import { ProductCardComponent } from '../product-card/product-card.component';

type QueryChange = Record<string, string | number | null>;

const ORDER_OPTIONS = Object.values(ShopOrderBy);

@Component({
  selector: 'cs-shop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSelectModule,
    TranslocoPipe,
    InViewDirective,
    ProductCardComponent,
    PaginationComponent,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
})
export class ShopComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly shop = inject(ShopStore);

  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  public readonly filter = this.shop.filter;
  public readonly results = this.shop.results;
  public readonly categories = this.shop.categories;
  public readonly colors = this.shop.colors;
  public readonly sizes = this.shop.sizes;
  public readonly orderOptions = ORDER_OPTIONS;

  public readonly products = computed(() => this.results.value()?.items ?? []);
  public readonly total = computed(() => this.results.value()?.total ?? 0);
  public readonly rangeStart = computed(() =>
    this.total() === 0 ? 0 : (this.filter().page - 1) * this.filter().pageSize + 1,
  );
  public readonly rangeEnd = computed(
    () => this.rangeStart() + this.products().length - (this.total() === 0 ? 0 : 1),
  );
  public readonly hasActiveFilters = computed(() => {
    const current = this.filter();
    return !!(
      current.productName ||
      current.categoryId ||
      current.colorId ||
      current.sizeId ||
      current.genderCode
    );
  });

  constructor() {
    effect(() => {
      const params = this.queryParams();
      const page = Number(params.get('page'));
      const orderBy = params.get('orderBy');
      const next: ShopFilter = {
        productName: params.get('productName'),
        categoryId: params.get('categoryId'),
        colorId: params.get('colorId'),
        sizeId: params.get('sizeId'),
        genderCode: params.get('g'),
        orderBy: ORDER_OPTIONS.find((option) => option === orderBy) ?? null,
        page: page > 0 ? page : 1,
        pageSize: DEFAULT_SHOP_FILTER.pageSize,
      };
      this.shop.filter.set(next);
    });
  }

  public search(event: Event): void {
    const value = (event.target as HTMLInputElement).value.trim();
    this.updateQuery({ productName: value || null });
  }

  public selectCategory(value: string | null): void {
    this.updateQuery({ categoryId: value || null });
  }

  public selectColor(value: string | null): void {
    this.updateQuery({ colorId: value || null });
  }

  public selectSize(value: string | null): void {
    this.updateQuery({ sizeId: value || null });
  }

  public selectGender(code: string | null): void {
    this.updateQuery({ g: code || null });
  }

  public selectOrder(value: string | null): void {
    this.updateQuery({ orderBy: value || null });
  }

  public changePage(page: number): void {
    this.updateQuery({ page }, false);
  }

  public clearFilters(): void {
    this.updateQuery({
      productName: null,
      categoryId: null,
      colorId: null,
      sizeId: null,
      g: null,
    });
  }

  private updateQuery(change: QueryChange, resetPage = true): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: resetPage ? { ...change, page: null } : change,
      queryParamsHandling: 'merge',
    });
  }
}
