import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../../application/safe-resource';
import { AuthStore } from '../../../../application/state/auth.store';
import { REVIEW_MAX_COMMENT, REVIEW_MAX_TITLE, RatingSummary, Review, STAR_VALUES, reviewIssues } from '../../../../core/model/review.model';
import { ReviewRepository } from '../../../../core/ports/review.repository';
import { ReviewVariantsComponent } from '../../../shared/components/review-variants/review-variants.component';
import { StarInputComponent } from '../../../shared/components/star-input/star-input.component';
import { StarRatingComponent } from '../../../shared/components/star-rating/star-rating.component';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { scrollToFragment } from '../../../shared/utils/scroll-to-fragment';

const PAGE_SIZE = 10;

/**
 * What customers say about a product: its stars and a breakdown, the reviews, and, for a customer who received it,
 * the form to write theirs (or change it). Anyone else sees why they cannot.
 */
@Component({
  selector: 'cs-product-reviews',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, TranslocoPipe, ReviewVariantsComponent, StarInputComponent, StarRatingComponent, LocalizedDatePipe],
  templateUrl: './product-reviews.component.html',
  styleUrl: './product-reviews.component.scss',
})
export class ProductReviewsComponent {
  private readonly repository = inject(ReviewRepository);
  private readonly auth = inject(AuthStore);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly productId = input.required<string>();

  public readonly lang = inject(LanguageService).active;
  public readonly stars = [...STAR_VALUES].reverse();
  public readonly maxTitle = REVIEW_MAX_TITLE;
  public readonly maxComment = REVIEW_MAX_COMMENT;

  /** Only the reviews with this many stars, or all of them. */
  public readonly starFilter = signal<number | null>(null);
  private readonly loaded = safeResource({
    params: () => ({ id: this.productId(), stars: this.starFilter() }),
    stream: ({ params }) => this.repository.forProduct(params.id, { page: 1, pageSize: PAGE_SIZE }, params.stars ?? undefined),
  });
  /** The pages after the first one, as they are asked for with "show more". */
  private readonly listKey = computed(() => `${this.productId()}|${this.starFilter()}`);
  private readonly more = linkedSignal<string, Review[]>({ source: () => this.listKey(), computation: () => [] });
  private readonly nextPage = linkedSignal<string, number>({ source: () => this.listKey(), computation: () => 2 });
  public readonly isLoadingMore = signal(false);

  public readonly isLoading = computed(() => this.loaded.isLoading() && !this.summary());
  /** The reviews could not be loaded, which is different from there being none. */
  public readonly loadFailed = computed(() => !this.loaded.isLoading() && !this.loaded.hasValue());
  /** The stars of the product stay on screen while a filtered list loads, instead of blinking. */
  public readonly summary = linkedSignal<RatingSummary | null, RatingSummary | null>({
    source: () => this.loaded.value()?.summary ?? null,
    computation: (next, previous) => next ?? previous?.value ?? null,
  });
  /** A filter that leaves nothing, which is different from the product having no reviews. */
  public readonly noneWithFilter = computed(() => this.starFilter() !== null && this.loaded.hasValue() && this.reviews().length === 0);
  public readonly reviews = computed(() => [...(this.loaded.value()?.reviews.items ?? []), ...this.more()]);
  public readonly canShowMore = computed(() => {
    const total = this.loaded.value()?.reviews.total ?? 0;
    return !this.isLoadingMore() && this.reviews().length < total;
  });
  public readonly bars = computed(() => {
    const summary = this.summary();
    return this.stars.map((star) => ({ star, votes: summary?.distribution[star - 1] ?? 0, share: summary?.count ? ((summary.distribution[star - 1] ?? 0) / summary.count) * 100 : 0 }));
  });

  public readonly mine = safeResource({
    params: () => (this.auth.isAuthenticated() ? this.productId() : undefined),
    stream: ({ params }) => this.repository.mine(params),
  });
  public readonly canReview = computed(() => this.mine.value()?.canReview ?? false);
  /** They wrote it already: a review is written once, and only the store can change it after that. */
  public readonly alreadyWritten = computed(() => this.mine.hasValue() && !!this.mine.value()?.review);

  public readonly rating = signal(0);
  public readonly title = signal('');
  public readonly comment = signal('');
  public readonly isSaving = signal(false);

  public readonly canSave = computed(
    () => !this.isSaving() && reviewIssues({ rating: this.rating(), title: this.title(), comment: this.comment() }).length === 0,
  );

  constructor() {
    scrollToFragment('reviews', 'reviews', () => this.summary() !== null);
  }

  public showMore(): void {
    if (!this.canShowMore()) {
      return;
    }
    this.isLoadingMore.set(true);
    this.repository
      .forProduct(this.productId(), { page: this.nextPage(), pageSize: PAGE_SIZE }, this.starFilter() ?? undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (loaded) => {
          this.more.update((shown) => [...shown, ...loaded.reviews.items]);
          this.nextPage.update((page) => page + 1);
          this.isLoadingMore.set(false);
        },
        error: () => this.isLoadingMore.set(false),
      });
  }

  /** Shows only the reviews of one star count; choosing the same one again shows all of them. */
  public filterBy(stars: number): void {
    this.starFilter.update((current) => (current === stars ? null : stars));
  }

  public clearFilter(): void {
    this.starFilter.set(null);
  }

  public retry(): void {
    this.loaded.reload();
  }

  public typeTitle(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value);
  }

  public typeComment(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    this.isSaving.set(true);
    this.repository
      .save(this.productId(), { rating: this.rating(), title: this.title().trim(), comment: this.comment().trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.notifications.success('reviews.saved');
          this.more.set([]);
          this.nextPage.set(2);
          this.loaded.reload();
          this.mine.reload();
        },
        error: () => {
          this.isSaving.set(false);
          this.mine.reload();
        },
      });
  }
}
