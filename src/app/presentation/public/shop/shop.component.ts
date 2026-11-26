import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { DEFAULT_SHOP_FILTER, ShopStore } from '../../../application/state/shop.store';
import { ShopFilter, ShopOrderBy } from '../../../core/model/catalog.model';
import { ScrollRowComponent } from '../../shared/components/scroll-row/scroll-row.component';
import { InViewDirective } from '../../shared/directives/in-view.directive';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ShopFiltersComponent } from './shop-filters/shop-filters.component';
import { ShopPagerComponent } from './shop-pager/shop-pager.component';
import { FilterParam, NO_FILTERS, injectShopFacets, injectShopNavigation } from './shop-query';

const ORDER_OPTIONS = Object.values(ShopOrderBy);

/** A filter in force, shown so it can be removed without opening the panel. */
interface ActiveFilter {
  param: FilterParam;
  label: string;
  labelKey?: string;
  hex?: string;
}

@Component({
  selector: 'cs-shop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink,
    TranslocoPipe,
    InViewDirective,
    ProductCardComponent,
    ShopPagerComponent,
    ScrollRowComponent,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
})
export class ShopComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly shop = inject(ShopStore);
  private readonly dialog = inject(MatDialog);
  private readonly scroller = inject(ViewportScroller);
  private readonly navigate = injectShopNavigation();
  private readonly facets = injectShopFacets();

  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  public readonly filter = this.shop.filter;
  public readonly results = this.shop.results;
  public readonly categories = this.shop.categories;

  public readonly products = computed(() => this.results.value()?.items ?? []);
  public readonly total = computed(() => this.results.value()?.total ?? 0);
  public readonly rangeStart = computed(() =>
    this.total() === 0 ? 0 : (this.filter().page - 1) * this.filter().pageSize + 1,
  );
  public readonly rangeEnd = computed(
    () => this.rangeStart() + this.products().length - (this.total() === 0 ? 0 : 1),
  );

  public readonly activeFilters = computed<ActiveFilter[]>(() => {
    const search = this.filter().productName;
    const picked = this.facets().flatMap((facet) =>
      facet.selected ? [{ ...facet.selected, param: facet.param }] : [],
    );
    return search ? [{ param: 'productName', label: `“${search}”` }, ...picked] : picked;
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

  /** The categories sit under the products; the ones of the new category must be read from the top. */
  public toTop(): void {
    this.scroller.scrollToPosition([0, 0]);
  }

  public openFilters(): void {
    this.dialog.open(ShopFiltersComponent, {
      position: { top: '0', right: '0' },
      height: '100vh',
      width: '400px',
      maxWidth: '100vw',
      panelClass: 'shop-filters-panel',
      enterAnimationDuration: 0,
      exitAnimationDuration: 0,
    });
  }

  public removeFilter(param: FilterParam): void {
    this.navigate({ [param]: null });
  }

  public clearFilters(): void {
    this.navigate({ ...NO_FILTERS });
  }
}
