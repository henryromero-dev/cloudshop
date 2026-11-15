import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { isFinal } from '../../../../core/model/order-status';
import { Order } from '../../../../core/model/sales.model';
import { OrderProgressComponent } from '../../../shared/components/order-progress/order-progress.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { ORDER_STATUS_BADGE } from '../../../shared/utils/order-status-badge';

const MAX_THUMBNAILS = 4;

/**
 * One order in the list: what it is, where it is on its way, and what is in it. The whole card opens the order; an
 * order that is still open also has its own way into the chat with the store.
 */
@Component({
  selector: 'cs-order-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatIconModule, TranslocoPipe, OrderProgressComponent, LocalizedCurrencyPipe, LocalizedDatePipe],
  templateUrl: './order-card.component.html',
  styleUrl: './order-card.component.scss',
})
export class OrderCardComponent {
  public readonly order = input.required<Order>();
  /** Replies from the store that were not read yet. */
  public readonly unread = input(0);

  public readonly lang = inject(LanguageService).active;

  public readonly badge = computed(() => ORDER_STATUS_BADGE[this.order().status]);
  /** Only an order that is not delivered or cancelled can still be written about. */
  public readonly isOpen = computed(() => !isFinal(this.order().status));
  public readonly thumbnails = computed(() => this.order().items.slice(0, MAX_THUMBNAILS));
  public readonly hiddenItems = computed(() => Math.max(0, this.order().items.length - MAX_THUMBNAILS));
  public readonly units = computed(() => this.order().items.reduce((sum, item) => sum + item.quantity, 0));
}
