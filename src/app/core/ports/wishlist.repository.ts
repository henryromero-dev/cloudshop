import { Observable } from 'rxjs';
import { Product } from '../model/catalog.model';

/** The products a signed-in customer saved to come back to. */
export abstract class WishlistRepository {
  /** The saved products that are still for sale, most recently saved first. */
  abstract list(): Observable<Product[]>;
  abstract add(productId: string): Observable<void>;
  abstract remove(productId: string): Observable<void>;
}
