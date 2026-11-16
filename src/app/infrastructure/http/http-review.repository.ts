import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Page, PageRequest } from '../../core/model/page.model';
import { AdminReview, MyReview, ProductReviews, Review, ReviewDraft, ReviewVisibility } from '../../core/model/review.model';
import { ReviewRepository } from '../../core/ports/review.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpReviewRepository extends ReviewRepository {
  private readonly api = inject(ApiClient);

  public forProduct(productId: string, request: PageRequest, rating?: number): Observable<ProductReviews> {
    const params = rating === undefined ? { ...request } : { ...request, rating };
    return this.api.get<ProductReviews>(`/products/${productId}/reviews`, { params });
  }

  public mine(productId: string): Observable<MyReview> {
    return this.api.get<MyReview>(`/products/${productId}/reviews/mine`, { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });
  }

  public reviewedInOrder(orderId: string): Observable<string[]> {
    return this.api
      .get<{ productIds: string[] }>(`/orders/${orderId}/reviews`, { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) })
      .pipe(map((reviewed) => reviewed.productIds));
  }

  public save(productId: string, draft: ReviewDraft): Observable<Review> {
    return this.api.put<Review>(`/products/${productId}/reviews/mine`, draft);
  }

  public list(request: PageRequest, filter: { visibility: ReviewVisibility }): Observable<Page<AdminReview>> {
    return this.api.get<Page<AdminReview>>('/admin/reviews', { params: { ...request, ...filter } });
  }

  public edit(id: string, text: { title: string; comment: string }): Observable<AdminReview> {
    return this.api.put<AdminReview>(`/admin/reviews/${id}`, text);
  }

  public setHidden(id: string, hidden: boolean): Observable<AdminReview> {
    return this.api.put<AdminReview>(`/admin/reviews/${id}/hidden`, { hidden });
  }

  public reply(id: string, reply: string | null): Observable<AdminReview> {
    return this.api.put<AdminReview>(`/admin/reviews/${id}/reply`, { reply });
  }
}
