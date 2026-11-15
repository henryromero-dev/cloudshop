import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedBolivaresPipe } from '../../../shared/pipes/localized-bolivares.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { OrderEditor } from './order-editor';

/** What the order recorded when it was placed and cannot be edited: where it goes, how it was paid, and its history. */
@Component({
  selector: 'cs-order-details-panels',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatIconModule, TranslocoPipe, LocalizedBolivaresPipe, LocalizedDatePipe],
  templateUrl: './order-details-panels.component.html',
  styleUrl: './order-details-panels.component.scss',
})
export class OrderDetailsPanelsComponent {
  public readonly editor = inject(OrderEditor);
  public readonly lang = inject(LanguageService).active;
}
