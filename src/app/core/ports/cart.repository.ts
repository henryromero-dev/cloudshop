import { Observable } from 'rxjs';
import { CartItem } from '../model/checkout';
import { CartLine } from '../model/sales.model';

/**
 * The cart saved on the server for the signed-in customer.
 * The server prices every line from the catalog, so what comes back is always up to date.
 */
export abstract class CartRepository {
  abstract get(): Observable<CartLine[]>;
  abstract replace(items: CartItem[]): Observable<CartLine[]>;
  /** Adds items on top of the saved cart, summing quantities of repeated variants. */
  abstract merge(items: CartItem[]): Observable<CartLine[]>;
  /** Prices a bag that is not saved on the server (a guest's): drops what cannot be bought and trims to the stock. */
  abstract price(items: CartItem[]): Observable<CartLine[]>;
}
