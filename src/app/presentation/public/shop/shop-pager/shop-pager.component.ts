import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** End of a page of the shop: how much of the catalog has gone by, and the way back and forth. */
@Component({
  selector: 'cs-shop-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslocoPipe],
  templateUrl: './shop-pager.component.html',
  styleUrl: './shop-pager.component.scss',
})
export class ShopPagerComponent {
  private readonly scroller = inject(ViewportScroller);

  public readonly total = input.required<number>();
  public readonly page = input.required<number>();
  public readonly pageSize = input.required<number>();

  public readonly totalPages = computed(() => Math.ceil(this.total() / this.pageSize()));
  public readonly rangeStart = computed(() => (this.page() - 1) * this.pageSize() + 1);
  public readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  public readonly progress = computed(() => (this.rangeEnd() / this.total()) * 100);

  /** The buttons sit under the products; the next page must be read from the top. */
  public toTop(): void {
    this.scroller.scrollToPosition([0, 0]);
  }
}
