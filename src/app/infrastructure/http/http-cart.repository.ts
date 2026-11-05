import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CartItem } from '../../core/model/checkout';
import { CartLine } from '../../core/model/sales.model';
import { CartRepository } from '../../core/ports/cart.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

/** Cart syncing happens in the background, so a failure never pops a message in the user's face. */
const quiet = () => ({ context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });

@Injectable()
export class HttpCartRepository extends CartRepository {
  private readonly api = inject(ApiClient);

  public get(): Observable<CartLine[]> {
    return this.api.get<CartLine[]>('/cart', quiet());
  }

  public replace(items: CartItem[]): Observable<CartLine[]> {
    return this.api.put<CartLine[]>('/cart', { items }, quiet());
  }

  public price(items: CartItem[]): Observable<CartLine[]> {
    return this.api.post<CartLine[]>('/cart/price', { items }, quiet());
  }

  public merge(items: CartItem[]): Observable<CartLine[]> {
    return this.api.post<CartLine[]>('/cart/merge', { items }, quiet());
  }
}
