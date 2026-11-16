import { Product } from './catalog.model';

export const STORE_CURRENCY = 'USD';
const DESCRIPTION_MAX = 500;

export interface ProductStructuredDataInput {
  product: Product;
  /** What the shown variant costs now (its discount already applied). */
  price: number;
  inStock: boolean;
  sku: string;
  /** Where the store lives (`https://shop.example`), to make addresses absolute. */
  origin: string;
}

const absolute = (address: string, origin: string): string | null => {
  try {
    return address ? new URL(address, origin).href : null;
  } catch {
    return null;
  }
};

/**
 * What search engines read to show a product with its price and, when it has reviews, its stars (schema.org
 * `Product`). The stars are the average of the visible reviews, which is what the page shows too: markup that does
 * not match the page gets ignored. Pure.
 */
export function buildProductStructuredData(input: ProductStructuredDataInput): Record<string, unknown> {
  const { product, origin } = input;
  const image = absolute(product.mainImage, origin);
  const description = product.description.trim().replace(/\s+/g, ' ').slice(0, DESCRIPTION_MAX);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    ...(description ? { description } : {}),
    ...(image ? { image: [image] } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(input.sku ? { sku: input.sku } : {}),
    offers: {
      '@type': 'Offer',
      url: new URL(`/product/${product.id}`, origin).href,
      priceCurrency: STORE_CURRENCY,
      price: input.price.toFixed(2),
      availability: input.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
    ...(product.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAverage,
            reviewCount: product.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}
