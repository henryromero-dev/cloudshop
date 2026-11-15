import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { OrderStatus } from '../../../../core/model/sales.model';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { OrderEditor } from './order-editor';

/** The four numbers that tell what an order is at a glance: when, who, how it is paid, and how much. */
@Component({
  selector: 'cs-order-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe, LocalizedCurrencyPipe, LocalizedDatePipe],
  templateUrl: './order-overview.component.html',
  styleUrl: './order-overview.component.scss',
})
export class OrderOverviewComponent {
  public readonly editor = inject(OrderEditor);
  public readonly lang = inject(LanguageService).active;

  public readonly isSettled = computed(() => {
    const status = this.editor.current()?.status;
    return status === OrderStatus.Paid || status === OrderStatus.Shipped || status === OrderStatus.Delivered;
  });
}
