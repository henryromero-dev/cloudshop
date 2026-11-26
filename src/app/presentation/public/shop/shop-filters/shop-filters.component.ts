import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogClose, MatDialogTitle } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { ShopStore } from '../../../../application/state/shop.store';
import { ShopOrderBy } from '../../../../core/model/catalog.model';
import { NO_FILTERS, injectShopFacets, injectShopNavigation } from '../shop-query';

/** Side panel with the search, the filters and the order of the shop. Every change applies at once. */
@Component({
  selector: 'cs-shop-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatDialogClose,
    MatDialogTitle,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatRadioModule,
    MatSelectModule,
    TranslocoPipe,
  ],
  templateUrl: './shop-filters.component.html',
  styleUrl: './shop-filters.component.scss',
})
export class ShopFiltersComponent {
  private readonly shop = inject(ShopStore);
  private readonly navigate = injectShopNavigation();

  public readonly facets = injectShopFacets();
  public readonly filter = this.shop.filter;
  public readonly orderOptions = Object.values(ShopOrderBy);
  public readonly loading = this.shop.results.isLoading;
  public readonly total = computed(() => this.shop.results.value()?.total ?? 0);

  public search(text: string): void {
    this.navigate({ productName: text.trim() || null });
  }

  public select(param: string, value: string): void {
    this.navigate({ [param]: value || null });
  }

  public clear(): void {
    this.navigate({ ...NO_FILTERS });
  }
}
