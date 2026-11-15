import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { ORDER_STEPS, isFinal } from '../../../../core/model/order-status';
import { OrderStatus } from '../../../../core/model/sales.model';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { OrderEditor } from './order-editor';

/** Moving to these is final, so it is asked about first. Cancelling also gives the stock back. */
const NEEDS_CONFIRMATION: readonly OrderStatus[] = [OrderStatus.Delivered, OrderStatus.Cancelled];

const ACTION_ICONS: Record<OrderStatus, string> = {
  [OrderStatus.Pending]: 'schedule',
  [OrderStatus.Paid]: 'payments',
  [OrderStatus.Shipped]: 'local_shipping',
  [OrderStatus.Delivered]: 'task_alt',
  [OrderStatus.Cancelled]: 'block',
};

/**
 * Where the order is on its way, and what can be done next. Moving it on is one click on its own: it does not need the
 * order to be opened for editing. A new order has no status to move yet, so it only chooses the one it starts with.
 */
@Component({
  selector: 'cs-order-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [NgTemplateOutlet, MatButtonModule, MatFormFieldModule, MatIconModule, MatSelectModule, TranslocoPipe],
  templateUrl: './order-status.component.html',
  styleUrl: './order-status.component.scss',
})
export class OrderStatusComponent {
  public readonly editor = inject(OrderEditor);
  private readonly confirmDialog = inject(ConfirmDialogService);

  public readonly statuses = Object.values(OrderStatus);
  public readonly steps = ORDER_STEPS;
  public readonly cancelled = OrderStatus.Cancelled;

  public readonly status = computed(() => this.editor.current()?.status ?? OrderStatus.Pending);
  public readonly stepIndex = computed(() => this.steps.indexOf(this.status() as (typeof ORDER_STEPS)[number]));
  public readonly isCancelled = computed(() => this.status() === OrderStatus.Cancelled);
  public readonly isClosed = computed(() => isFinal(this.status()));
  /** Explains what happens with the stock of a storefront order, since it depends on its status. */
  public readonly stockNoteKey = computed(() => {
    const loaded = this.editor.current();
    if (!loaded?.payment) return null;
    if (loaded.stockReserved) return 'backoffice.order.stock_held';
    return loaded.status === OrderStatus.Pending ? 'backoffice.order.stock_not_taken' : null;
  });

  public iconFor(target: OrderStatus): string {
    return ACTION_ICONS[target];
  }

  public move(target: OrderStatus): void {
    if (!NEEDS_CONFIRMATION.includes(target)) {
      this.editor.changeStatus(target);
      return;
    }
    this.confirmDialog
      .confirm({
        titleKey: `backoffice.order.confirm.${target}.title`,
        messageKey: `backoffice.order.confirm.${target}.message`,
      })
      .subscribe((confirmed) => {
        if (confirmed) {
          this.editor.changeStatus(target);
        }
      });
  }
}
