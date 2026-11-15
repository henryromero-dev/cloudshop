import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { DashboardRepository } from '../../../core/ports/dashboard.repository';
import { LanguageService } from '../../shared/services/language.service';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { safeResource } from '../../../application/safe-resource';
import { MessagesPanelComponent } from '../messages/messages-panel.component';

interface StatCard {
  labelKey: string;
  icon: string;
  value: string;
  route: string;
}

@Component({
  selector: 'cs-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatIconModule, TranslocoPipe, MessagesPanelComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly dashboard = inject(DashboardRepository);
  private readonly language = inject(LanguageService);
  private readonly currency = new LocalizedCurrencyPipe();

  public readonly stats = safeResource({ stream: () => this.dashboard.getStats() });

  public readonly cards = computed<StatCard[]>(() => {
    const stats = this.stats.value();
    if (!stats) {
      return [];
    }
    return [
      { labelKey: 'backoffice.dashboard.orders', icon: 'shopping_cart', value: String(stats.orders), route: '/backoffice/orders' },
      { labelKey: 'backoffice.dashboard.revenue', icon: 'payments', value: this.currency.transform(stats.revenue, this.language.active()), route: '/backoffice/orders' },
      { labelKey: 'backoffice.dashboard.products', icon: 'checkroom', value: String(stats.products), route: '/backoffice/products' },
      { labelKey: 'backoffice.dashboard.categories', icon: 'category', value: String(stats.categories), route: '/backoffice/categories' },
      { labelKey: 'backoffice.dashboard.customers', icon: 'people', value: String(stats.customers), route: '/backoffice/customers' },
      { labelKey: 'backoffice.dashboard.low_stock', icon: 'warning', value: String(stats.lowStockVariants), route: '/backoffice/products' },
    ];
  });
}
