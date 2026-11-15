import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { InboxThread, MessageSender } from '../../../core/model/order-chat.model';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { ORDER_STATUS_BADGE } from '../../shared/utils/order-status-badge';

/** The list of conversations, each one leading to the chat of its order. */
@Component({
  selector: 'cs-messages-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatIconModule, TranslocoPipe, LocalizedDatePipe],
  templateUrl: './messages-table.component.html',
  styleUrl: './messages-table.component.scss',
})
export class MessagesTableComponent {
  private readonly router = inject(Router);

  public readonly threads = input.required<InboxThread[]>();
  public readonly loading = input(false);

  public readonly lang = inject(LanguageService).active;
  public readonly badges = ORDER_STATUS_BADGE;
  public readonly written = MessageSender;

  public open(thread: InboxThread): void {
    void this.router.navigate(['/backoffice/order', thread.orderId], { fragment: 'chat' });
  }
}
