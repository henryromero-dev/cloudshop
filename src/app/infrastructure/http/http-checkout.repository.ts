import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  BinancePayment,
  BinancePaymentCommand,
  CartItem,
  CheckoutConfig,
  ContactOrderCommand,
  PagoMovilOrderCommand,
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
  public quote(items: CartItem[], promoCode?: string): Observable<Quote> {
    const trimmed = promoCode?.trim();
    return this.api.post<Quote>(
      '/checkout/quote',
      trimmed ? { items, promoCode: trimmed } : { items },
      { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) },
    );
  }

  public placeContactOrder(command: ContactOrderCommand): Observable<Order> {
    return this.api.post<OrderDto>('/checkout/orders', command).pipe(map(toOrder));
  }

  public placePagoMovilOrder(command: PagoMovilOrderCommand): Observable<Order> {
    return this.api.post<OrderDto>('/checkout/pago-movil/orders', command).pipe(map(toOrder));
  }

  public createPaypalPayment(command: PaypalPaymentCommand): Observable<PaypalPayment> {
    return this.api.post<PaypalPayment>('/checkout/paypal/orders', command);
  }

  public capturePaypalPayment(providerOrderId: string): Observable<Order> {
    return this.api
      .post<OrderDto>(`/checkout/paypal/orders/${encodeURIComponent(providerOrderId)}/capture`)
      .pipe(map(toOrder));
  }

  public createBinancePayment(command: BinancePaymentCommand): Observable<BinancePayment> {
    return this.api.post<BinancePayment>('/checkout/binance/orders', command);
  }

  public confirmBinancePayment(reference: string): Observable<Order> {
    // "Not paid yet" is expected while waiting, so it is handled by the page instead of raising a message each time.
    return this.api
      .post<OrderDto>(`/checkout/binance/orders/${encodeURIComponent(reference)}/confirm`, undefined, {
        context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
      })
      .pipe(map(toOrder));
  }

  public downloadOrderPdf(id: string): Observable<Blob> {
    return this.api.getBlob(`/checkout/orders/${id}/pdf`);
  }

  public listMine(): Observable<Order[]> {
    return this.api.get<OrderDto[]>('/orders/mine').pipe(map((orders) => orders.map(toOrder)));
  }

  public markReceived(id: string): Observable<Order> {
    return this.api.post<OrderDto>(`/orders/mine/${id}/received`).pipe(map(toOrder));
  }

  public getOrder(id: string): Observable<Order | null> {
    return this.api.get<OrderDto>(`/checkout/orders/${id}`).pipe(map(toOrder), nullIfNotFound());
  }
}
