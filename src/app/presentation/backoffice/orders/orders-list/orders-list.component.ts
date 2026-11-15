import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { OrderStatus, OrderSummary } from '../../../../core/model/sales.model';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { ORDER_STATUS_BADGE } from '../../../shared/utils/order-status-badge';
import { safeResource } from '../../../../application/safe-resource';

interface OrderRow extends OrderSummary {
  badgeClass: string;
}

@Component({
  selector: 'cs-orders-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, 
    RouterLink,
    MatIconModule,
    TranslocoPipe,
    PaginationComponent,
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
  ],
  templateUrl: './orders-list.component.html',
  styleUrl: './orders-list.component.scss',
})
export class OrdersListComponent {
  private readonly repository = inject(OrderRepository);
  private readonly router = inject(Router);

  public readonly lang = inject(LanguageService).active;
  public readonly page = signal(1);
  public readonly pageSize = signal(10);

  public readonly orders = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize() }),
    stream: ({ params }) => this.repository.list(params),
  });

  public readonly rows = computed<OrderRow[]>(() =>
    (this.orders.value()?.items ?? []).map((order) => ({
      ...order,
      badgeClass: ORDER_STATUS_BADGE[order.status as OrderStatus],
    })),
  );
  public readonly total = computed(() => this.orders.value()?.total ?? 0);

  public edit(order: OrderSummary): void {
    void this.router.navigate(['/backoffice/order', order.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }
}
