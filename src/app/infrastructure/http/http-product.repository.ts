import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  Product,
  ProductInput,
  ProductListFilter,
  ShopFilter,
  Variant,
} from '../../core/model/catalog.model';
import { Page, PageRequest } from '../../core/model/page.model';
import { ProductRepository, ProductVariantOption } from '../../core/ports/product.repository';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';

/**
 * The API takes ids for color/size/gender and ignores read-only fields (isMain and zIndex follow the list order).
 * A blank id marks a variant that does not exist yet.
 */
export const toVariantBody = (variant: Variant) => ({
  id: variant.id || undefined,
  name: variant.name,
  sku: variant.sku,
  stock: variant.stock,
  expectedStock: variant.id ? variant.loadedStock : undefined,
  price: variant.price,
  discount: variant.discount,
  tax: variant.tax,
  image: variant.image,
  active: variant.active,
  colorId: variant.color?.id ?? null,
  sizeId: variant.size?.id ?? null,
  genderId: variant.gender?.id ?? null,
});

/** Remembers the stock each variant had when it arrived, to send it back on save. */
export const rememberStock = (product: Product): Product => ({
  ...product,
  variants: product.variants.map((variant) => ({ ...variant, loadedStock: variant.stock })),
});

export const toProductBody = (input: ProductInput) => ({
  name: input.name,
  description: input.description,
  brand: input.brand,
  weight: input.weight,
  freeShipping: input.freeShipping,
  keywords: input.keywords,
  published: input.published,
  featured: input.featured,
  isNew: input.isNew,
  mainImage: input.mainImage,
  categoryIds: input.categoryIds,
  variants: input.variants.map(toVariantBody),
});

@Injectable()
export class HttpProductRepository extends ProductRepository {
  private readonly api = inject(ApiClient);

  public list(request: PageRequest, filter: ProductListFilter): Observable<Page<Product>> {
    return this.api.get<Page<Product>>('/admin/products', {
      params: { ...request, name: filter.name, brand: filter.brand, published: filter.published },
    });
  }

  public search(filter: ShopFilter): Observable<Page<Product>> {
    return this.api.get<Page<Product>>('/products', { params: { ...filter } });
  }

  public listFeatured(limit: number): Observable<Product[]> {
    return this.api.get<Product[]>('/products/featured', { params: { limit } });
  }

  public listNew(limit: number): Observable<Product[]> {
    return this.api.get<Product[]>('/products/new', { params: { limit } });
  }

  public listAllVariants(query: string): Observable<ProductVariantOption[]> {
    return this.api.get<ProductVariantOption[]>('/admin/variants/options', { params: { query } });
  }

  public getById(id: string): Observable<Product | null> {
    return this.api.get<Product>(`/admin/products/${id}`).pipe(map(rememberStock), nullIfNotFound());
  }

  public getPublishedById(id: string): Observable<Product | null> {
    return this.api.get<Product>(`/products/${id}`).pipe(nullIfNotFound());
  }

  public save(input: ProductInput): Observable<Product> {
    const body = toProductBody(input);
    return input.id
      ? this.api.put<Product>(`/admin/products/${input.id}`, body)
      : this.api.post<Product>('/admin/products', body);
  }

  public delete(id: string): Observable<void> {
    return this.api.delete(`/admin/products/${id}`);
  }
}
