import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ORDER_STEPS } from '../../../../core/model/order-status';
import { OrderStatus } from '../../../../core/model/sales.model';

/**
 * Where an order is on its way, as four dots: the ones behind it filled, the current one ringed. Compact enough for a
 * card. A cancelled order is not on the way anymore, so it shows nothing (its status label says it).
 */
@Component({
  selector: 'cs-order-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe],
  templateUrl: './order-progress.component.html',
  styleUrl: './order-progress.component.scss',
})
export class OrderProgressComponent {
  public readonly status = input.required<OrderStatus>();

  public readonly steps = ORDER_STEPS;
  public readonly current = computed(() => (this.steps as readonly OrderStatus[]).indexOf(this.status()));
}
