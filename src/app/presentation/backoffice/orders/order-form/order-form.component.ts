import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { OrderStatus } from '../../../../core/model/sales.model';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { OrderChatComponent } from '../../../shared/components/order-chat/order-chat.component';
import { ORDER_STATUS_BADGE } from '../../../shared/utils/order-status-badge';
import { saveBlob } from '../../../shared/utils/save-blob';
import { scrollToFragment } from '../../../shared/utils/scroll-to-fragment';
import { OrderCustomerPanelComponent } from './order-customer-panel.component';
import { OrderDetailsPanelsComponent } from './order-details-panels.component';
import { OrderEditor } from './order-editor';
import { OrderItemsEditorComponent } from './order-items-editor.component';
import { OrderOverviewComponent } from './order-overview.component';
import { OrderStatusComponent } from './order-status.component';
import { OrderSummaryPanelComponent } from './order-summary-panel.component';

/**
 * The screen of an order, to make a new one or to follow and edit an existing one. It only lays the parts out: what
 * they know and do is in `OrderEditor`, which every part of the screen shares.
 */
@Component({
  selector: 'cs-order-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    RouterLink,
    TranslocoPipe,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
    OrderChatComponent,
    OrderOverviewComponent,
    OrderStatusComponent,
    OrderItemsEditorComponent,
    OrderSummaryPanelComponent,
    OrderCustomerPanelComponent,
    OrderDetailsPanelsComponent,
  ],
  providers: [OrderEditor],
  templateUrl: './order-form.component.html',
  styleUrl: './order-form.component.scss',
})
export class OrderFormComponent {
  public readonly editor = inject(OrderEditor);
  private readonly orders = inject(OrderRepository);

  public readonly id = input<string>();

  public readonly badgeClass = computed(() => ORDER_STATUS_BADGE[this.editor.current()?.status ?? OrderStatus.Pending]);

  constructor() {
    effect(() => this.editor.id.set(this.id()));

    // A link to the chat of an order (the list, the inbox, the dashboard) lands on its panel instead of the top of the page.
    scrollToFragment('chat', 'order-chat', () => !!this.editor.current()?.userId);
  }

  public downloadPdf(): void {
    const order = this.editor.current();
    if (order) {
      this.orders.downloadPdf(order.id).subscribe((pdf) => saveBlob(pdf, `${order.number}.pdf`));
    }
  }
}
