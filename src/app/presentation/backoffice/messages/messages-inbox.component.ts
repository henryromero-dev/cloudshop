import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { InboxFeed } from '../../../application/state/inbox.feed';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { MessagesTableComponent } from './messages-table.component';

@Component({
  selector: 'cs-messages-inbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe, LoadingOverlayComponent, PaginationComponent, MessagesTableComponent],
  providers: [InboxFeed],
  templateUrl: './messages-inbox.component.html',
  styleUrl: './messages-inbox.component.scss',
})
export class MessagesInboxComponent {
  private readonly feed = inject(InboxFeed);

  public readonly page = this.feed.page;
  public readonly pageSize = this.feed.pageSize;
  public readonly loading = this.feed.loading;
  public readonly threads = this.feed.threads;
  public readonly total = this.feed.total;

  public changePageSize(size: number): void {
    this.feed.changePageSize(size);
  }
}
