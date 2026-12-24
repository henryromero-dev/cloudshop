export interface AuditInfo {
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface CategoryMeta {
  title: string;
  keywords: string;
  description: string;
}

export interface Category extends AuditInfo {
  id: string;
  name: string;
  code: string;
  description: string;
  image: string | null;
  featured: boolean;
  meta: CategoryMeta;
}

export type CategoryInput = Omit<Category, keyof AuditInfo | 'id'> & { id?: string };

export interface Color {
  id: string;
  name: string;
  code: string;
  hex: string;
}

export interface Size {
  id: string;
  name: string;
  code: string;
}

export interface Gender {
  id: string;
  name: string;
  code: string;
}

export interface Variant {
  id: string;
  name: string;
  sku: string;
  stock: number;
  price: number;
  discount: number;
  tax: number;
  image: string;
  isMain: boolean;
  active: boolean;
  zIndex: number;
  /** The stock when the product was loaded: lets the server tell a stock edit from sales that happened meanwhile. */
  loadedStock?: number;
  color: Color | null;
  size: Size | null;
  gender: Gender | null;
}

export interface Product extends AuditInfo {
  id: string;
  name: string;
  description: string;
  brand: string;
  weight: number;
  freeShipping: boolean;
  keywords: string;
  published: boolean;
  featured: boolean;
  isNew: boolean;
  mainImage: string;
  ratingAverage: number;
  ratingCount: number;
  categoryIds: string[];
  variants: Variant[];
}

export type ProductInput = Omit<Product, keyof AuditInfo | 'id' | 'ratingAverage' | 'ratingCount'> & { id?: string };

export interface ProductListFilter {
  name: string;
  brand: string;
  published: boolean | null;
}

export interface ShopFilter {
  productName: string | null;
  categoryId: string | null;
  colorId: string | null;
  sizeId: string | null;
  genderCode: string | null;
  orderBy: ShopOrderBy | null;
  page: number;
  pageSize: number;
}

export const ShopOrderBy = {
  PriceAsc: 'price-asc',
  PriceDesc: 'price-desc',
  NameAsc: 'name-asc',
  NameDesc: 'name-desc',
} as const;
export type ShopOrderBy = (typeof ShopOrderBy)[keyof typeof ShopOrderBy];
