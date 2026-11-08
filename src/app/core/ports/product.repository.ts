import { Observable } from 'rxjs';
import { Product, ProductInput, ProductListFilter, ShopFilter } from '../model/catalog.model';
import { Page, PageRequest } from '../model/page.model';

export abstract class ProductRepository {
  abstract list(request: PageRequest, filter: ProductListFilter): Observable<Page<Product>>;
  abstract search(filter: ShopFilter): Observable<Page<Product>>;
  abstract listFeatured(limit: number): Observable<Product[]>;
  abstract listNew(limit: number): Observable<Product[]>;
  abstract listAllVariants(query: string): Observable<ProductVariantOption[]>;
  abstract getById(id: string): Observable<Product | null>;
  abstract getPublishedById(id: string): Observable<Product | null>;
  abstract save(input: ProductInput): Observable<Product>;
  abstract delete(id: string): Observable<void>;
}

export interface ProductVariantOption {
  productId: string;
  variantId: string;
  name: string;
  sku: string;
  image: string;
  price: number;
  discount: number;
  tax: number;
}
