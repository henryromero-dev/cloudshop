import { Observable } from 'rxjs';
import {
  CartItem,
  CheckoutConfig,
  ContactOrderCommand,
  PaypalPayment,
  PaypalPaymentCommand,
  Quote,
} from '../model/checkout';
import { Order } from '../model/sales.model';

export abstract class CheckoutRepository {
  abstract getConfig(): Observable<CheckoutConfig>;
  abstract quote(items: CartItem[]): Observable<Quote>;
  abstract placeContactOrder(command: ContactOrderCommand): Observable<Order>;
  abstract createPaypalPayment(command: PaypalPaymentCommand): Observable<PaypalPayment>;
  abstract capturePaypalPayment(providerOrderId: string): Observable<Order>;
  abstract getOrder(id: string): Observable<Order | null>;
  abstract downloadOrderPdf(id: string): Observable<Blob>;
}
