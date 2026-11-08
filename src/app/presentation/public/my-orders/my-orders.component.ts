import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { Order } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { ORDER_STATUS_BADGE } from '../../shared/utils/order-status-badge';

const MAX_THUMBNAILS = 4;

@Component({
  selector: 'cs-my-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
  ],
  templateUrl: './my-orders.component.html',
  styleUrl: './my-orders.component.scss',
})
export class MyOrdersComponent {
  private readonly checkout = inject(CheckoutRepository);

  public readonly lang = inject(LanguageService).active;
  public readonly badges = ORDER_STATUS_BADGE;

  public readonly orders = safeResource({ stream: () => this.checkout.listMine() });
  public readonly list = computed(() => this.orders.value() ?? []);

  public thumbnails(order: Order): Order['items'] {
    return order.items.slice(0, MAX_THUMBNAILS);
  }

  public hiddenItems(order: Order): number {
    return Math.max(0, order.items.length - MAX_THUMBNAILS);
  }

  public unitCount(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }
}
