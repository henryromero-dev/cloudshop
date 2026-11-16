import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AdminReview, REVIEW_MAX_COMMENT, REVIEW_MAX_REPLY, REVIEW_MAX_TITLE, ReviewVisibility } from '../../../core/model/review.model';
import { ReviewRepository } from '../../../core/ports/review.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { ReviewVariantsComponent } from '../../shared/components/review-variants/review-variants.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';

/**
 * Everything customers wrote. A review is published as soon as it is written; here the store can hide one (it stays
 * stored, and can be shown again) and answer it in public.
 */
@Component({
  selector: 'cs-reviews-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    TranslocoPipe,
    LoadingOverlayComponent,
    PaginationComponent,
    ReviewVariantsComponent,
    StarRatingComponent,
    LocalizedDatePipe,
  ],
  templateUrl: './reviews-list.component.html',
  styleUrl: './reviews-list.component.scss',
})
export class ReviewsListComponent {
  private readonly repository = inject(ReviewRepository);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly visibilities = [ReviewVisibility.All, ReviewVisibility.Visible, ReviewVisibility.Hidden];
  public readonly maxReply = REVIEW_MAX_REPLY;
  public readonly maxTitle = REVIEW_MAX_TITLE;
  public readonly maxComment = REVIEW_MAX_COMMENT;

  public readonly visibility = signal<ReviewVisibility>(ReviewVisibility.All);
  public readonly page = signal(1);
  public readonly pageSize = signal(10);

  public readonly reviews = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize(), visibility: this.visibility() }),
    stream: ({ params }) => this.repository.list({ page: params.page, pageSize: params.pageSize }, { visibility: params.visibility }),
  });
  public readonly rows = computed(() => this.reviews.value()?.items ?? []);
  public readonly total = computed(() => this.reviews.value()?.total ?? 0);

  /** The review being answered, and the answer typed so far. */
  public readonly replyingTo = signal<string | null>(null);
  public readonly replyText = signal('');
  /** The review whose words are being corrected, and the text typed so far. */
  public readonly editing = signal<string | null>(null);
  public readonly editTitle = signal('');
  public readonly editComment = signal('');
  public readonly isSaving = signal(false);
  public readonly canSendReply = computed(() => !this.isSaving() && this.replyText().length <= REVIEW_MAX_REPLY);

  public filter(visibility: ReviewVisibility): void {
    this.visibility.set(visibility);
    this.page.set(1);
    this.cancelReply();
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public toggleHidden(review: AdminReview): void {
    this.run(this.repository.setHidden(review.id, !review.hiddenAt), review.hiddenAt ? 'backoffice.reviews.shown' : 'backoffice.reviews.hidden');
  }

  public startReply(review: AdminReview): void {
    this.cancelEdit();
    this.replyingTo.set(review.id);
    this.replyText.set(review.reply ?? '');
  }

  public startEdit(review: AdminReview): void {
    this.cancelReply();
    this.editing.set(review.id);
    this.editTitle.set(review.title);
    this.editComment.set(review.comment);
  }

  public cancelEdit(): void {
    this.editing.set(null);
  }

  public typeEditTitle(event: Event): void {
    this.editTitle.set((event.target as HTMLInputElement).value);
  }

  public typeEditComment(event: Event): void {
    this.editComment.set((event.target as HTMLTextAreaElement).value);
  }

  public sendEdit(): void {
    const id = this.editing();
    if (!id || this.isSaving()) {
      return;
    }
    this.run(this.repository.edit(id, { title: this.editTitle().trim(), comment: this.editComment().trim() }), 'backoffice.reviews.edit_saved', () => this.cancelEdit());
  }

  public cancelReply(): void {
    this.replyingTo.set(null);
    this.replyText.set('');
  }

  public typeReply(event: Event): void {
    this.replyText.set((event.target as HTMLTextAreaElement).value);
  }

  public sendReply(): void {
    const id = this.replyingTo();
    if (!id || !this.canSendReply()) {
      return;
    }
    this.run(this.repository.reply(id, this.replyText().trim() || null), 'backoffice.reviews.reply_saved', () => this.cancelReply());
  }

  private run(request: ReturnType<ReviewRepository['setHidden']>, messageKey: string, done?: () => void): void {
    this.isSaving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.notifications.success(messageKey);
        done?.();
        this.reviews.reload();
      },
      error: () => this.isSaving.set(false),
    });
  }
}
