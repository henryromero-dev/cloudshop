import { Observable } from 'rxjs';
import { Page, PageRequest } from '../model/page.model';
import { AdminReview, MyReview, ProductReviews, Review, ReviewDraft, ReviewVisibility } from '../model/review.model';

export abstract class ReviewRepository {
  abstract forProduct(productId: string, request: PageRequest, rating?: number): Observable<ProductReviews>;
  abstract mine(productId: string): Observable<MyReview>;
  /** Which products of the order the signed-in customer already reviewed. */
  abstract reviewedInOrder(orderId: string): Observable<string[]>;
  abstract save(productId: string, draft: ReviewDraft): Observable<Review>;
  abstract list(request: PageRequest, filter: { visibility: ReviewVisibility }): Observable<Page<AdminReview>>;
  /** An admin corrects the words of a review. */
  abstract edit(id: string, text: { title: string; comment: string }): Observable<AdminReview>;
  abstract setHidden(id: string, hidden: boolean): Observable<AdminReview>;
  abstract reply(id: string, reply: string | null): Observable<AdminReview>;
}
