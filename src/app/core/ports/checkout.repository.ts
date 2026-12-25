import { Observable } from 'rxjs';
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
} from '../model/checkout';
import { Order } from '../model/sales.model';

export abstract class CheckoutRepository {
  abstract getConfig(): Observable<CheckoutConfig>;
  abstract quote(items: CartItem[], promoCode?: string): Observable<Quote>;
  abstract placeContactOrder(command: ContactOrderCommand): Observable<Order>;
  abstract placePagoMovilOrder(command: PagoMovilOrderCommand): Observable<Order>;
  abstract createPaypalPayment(command: PaypalPaymentCommand): Observable<PaypalPayment>;
  abstract capturePaypalPayment(providerOrderId: string): Observable<Order>;
  abstract createBinancePayment(command: BinancePaymentCommand): Observable<BinancePayment>;
  abstract confirmBinancePayment(reference: string): Observable<Order>;
  abstract getOrder(id: string): Observable<Order | null>;
  abstract listMine(): Observable<Order[]>;
  abstract markReceived(id: string): Observable<Order>;
  abstract downloadOrderPdf(id: string): Observable<Blob>;
}
