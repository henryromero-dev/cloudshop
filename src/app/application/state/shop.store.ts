import { Injectable, inject, signal } from '@angular/core';
import { ShopFilter } from '../../core/model/catalog.model';
import { CategoryRepository } from '../../core/ports/category.repository';
import { ProductRepository } from '../../core/ports/product.repository';
import { ReferenceDataRepository } from '../../core/ports/reference-data.repository';
import { safeResource } from '../safe-resource';

export const DEFAULT_SHOP_FILTER: ShopFilter = {
  productName: null,
  categoryId: null,
  colorId: null,
  sizeId: null,
  genderCode: null,
  orderBy: null,
  page: 1,
  pageSize: 12,
};

@Injectable({ providedIn: 'root' })
export class ShopStore {
  private readonly products = inject(ProductRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly referenceData = inject(ReferenceDataRepository);

  public readonly filter = signal<ShopFilter>(DEFAULT_SHOP_FILTER);

  public readonly results = safeResource({
    params: () => this.filter(),
    stream: ({ params }) => this.products.search(params),
  });

  public readonly categories = safeResource({
    stream: () => this.categoryRepository.listAll(),
  });

  public readonly colors = safeResource({
    stream: () => this.referenceData.listColors(),
  });

  public readonly sizes = safeResource({
    stream: () => this.referenceData.listSizes(),
  });
}
