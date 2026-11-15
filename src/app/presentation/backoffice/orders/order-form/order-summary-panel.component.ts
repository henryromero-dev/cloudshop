import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { OrderEditor } from './order-editor';

/** What the order adds up to, live while its articles are being edited. */
@Component({
  selector: 'cs-order-summary-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe, LocalizedCurrencyPipe],
  templateUrl: './order-summary-panel.component.html',
  styleUrl: './order-summary-panel.component.scss',
})
export class OrderSummaryPanelComponent {
  public readonly editor = inject(OrderEditor);
  public readonly lang = inject(LanguageService).active;
}
