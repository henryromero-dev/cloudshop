import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { OrderEditor } from './order-editor';

/** Whose order it is. The customer can be changed while editing, whatever the status of the order. */
@Component({
  selector: 'cs-order-customer-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatFormFieldModule, MatIconModule, MatSelectModule, RouterLink, TranslocoPipe],
  templateUrl: './order-customer-panel.component.html',
  styleUrl: './order-customer-panel.component.scss',
})
export class OrderCustomerPanelComponent {
  public readonly editor = inject(OrderEditor);
}
