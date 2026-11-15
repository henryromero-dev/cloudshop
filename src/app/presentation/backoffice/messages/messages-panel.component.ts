import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { InboxFeed } from '../../../application/state/inbox.feed';
import { UnreadMessagesStore } from '../../../application/state/unread-messages.store';
import { MessagesTableComponent } from './messages-table.component';

const LATEST = 5;

/** The latest conversations with customers, for the dashboard. The full list is the Messages page. */
@Component({
  selector: 'cs-messages-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, TranslocoPipe, MessagesTableComponent],
  providers: [InboxFeed],
  templateUrl: './messages-panel.component.html',
  styleUrl: './messages-panel.component.scss',
})
export class MessagesPanelComponent {
  public readonly feed = inject(InboxFeed);
  public readonly unread = inject(UnreadMessagesStore).threads;

  constructor() {
    this.feed.pageSize.set(LATEST);
  }
}
