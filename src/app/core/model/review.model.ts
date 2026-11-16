export const REVIEW_MAX_TITLE = 120;
export const REVIEW_MAX_COMMENT = 2000;
export const REVIEW_MAX_REPLY = 1000;
export const STAR_VALUES = [1, 2, 3, 4, 5] as const;

/** The color and size of what was bought, as they were when the review was written. */
export interface ReviewVariant {
  color: string | null;
  colorHex: string | null;
  size: string | null;
}

export interface Review {
  id: string;
  variants: ReviewVariant[];
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface RatingSummary {
  average: number;
  count: number;
  distribution: number[];
}

export interface ProductReviews {
  summary: RatingSummary;
  reviews: { items: Review[]; total: number; page: number; pageSize: number };
}

export interface MyReview {
  review: Review | null;
  canReview: boolean;
}

export interface ReviewDraft {
  rating: number;
  title: string;
  comment: string;
}

export const ReviewVisibility = { All: 'all', Visible: 'visible', Hidden: 'hidden' } as const;
export type ReviewVisibility = (typeof ReviewVisibility)[keyof typeof ReviewVisibility];

export interface AdminReview extends Review {
  productId: string;
  productName: string;
  hiddenAt: string | null;
}

export function reviewIssues(draft: ReviewDraft): ('rating' | 'title' | 'comment')[] {
  const issues: ('rating' | 'title' | 'comment')[] = [];
  if (!Number.isInteger(draft.rating) || draft.rating < 1 || draft.rating > 5) {
    issues.push('rating');
  }
  if (draft.title.trim().length > REVIEW_MAX_TITLE) {
    issues.push('title');
  }
  if (draft.comment.trim().length > REVIEW_MAX_COMMENT) {
    issues.push('comment');
  }
  return issues;
}
