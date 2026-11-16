import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Product } from '../../core/model/catalog.model';
import { WishlistRepository } from '../../core/ports/wishlist.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpWishlistRepository extends WishlistRepository {
  private readonly api = inject(ApiClient);

  /** Asked for when the session opens, in the background: a failure only leaves the hearts empty. */
  public list(): Observable<Product[]> {
    return this.api.get<Product[]>('/wishlist', { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });
  }

  public add(productId: string): Observable<void> {
    return this.api.put<unknown>(`/wishlist/${productId}`, null).pipe(map(() => undefined));
  }

  public remove(productId: string): Observable<void> {
    return this.api.delete(`/wishlist/${productId}`);
  }
}
