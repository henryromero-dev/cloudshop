import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  CartItem,
  CheckoutConfig,
  ContactOrderCommand,
  PaypalPayment,
  PaypalPaymentCommand,
  Quote,
} from '../../core/model/checkout';
import { Order } from '../../core/model/sales.model';
import { CheckoutRepository } from '../../core/ports/checkout.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';
import { OrderDto, toOrder } from './order.mapper';

@Injectable()
export class HttpCheckoutRepository extends CheckoutRepository {
  private readonly api = inject(ApiClient);

  public getConfig(): Observable<CheckoutConfig> {
    return this.api.get<CheckoutConfig>('/checkout/config');
  }

  /**
   * A quote is requested on every cart change; failures (e.g. out of stock) are shown inline by the checkout page.
   */
  public quote(items: CartItem[]): Observable<Quote> {
    return this.api.post<Quote>(
      '/checkout/quote',
      { items },
      { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) },
    );
  }

  public placeContactOrder(command: ContactOrderCommand): Observable<Order> {
    return this.api.post<OrderDto>('/checkout/orders', command).pipe(map(toOrder));
  }

  public createPaypalPayment(command: PaypalPaymentCommand): Observable<PaypalPayment> {
    return this.api.post<PaypalPayment>('/checkout/paypal/orders', command);
  }

  public capturePaypalPayment(providerOrderId: string): Observable<Order> {
    return this.api
      .post<OrderDto>(`/checkout/paypal/orders/${encodeURIComponent(providerOrderId)}/capture`)
      .pipe(map(toOrder));
  }

  public downloadOrderPdf(id: string): Observable<Blob> {
    return this.api.getBlob(`/checkout/orders/${id}/pdf`);
  }

  public getOrder(id: string): Observable<Order | null> {
    return this.api.get<OrderDto>(`/checkout/orders/${id}`).pipe(map(toOrder), nullIfNotFound());
  }
}
