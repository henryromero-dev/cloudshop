import { describe, expect, it } from 'vitest';
import { Product } from './catalog.model';
import { buildProductStructuredData } from './product-structured-data';

const product = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'p-1',
    name: 'Classic Tee',
    brand: 'Nimbus',
    description: 'Soft cotton.\n\nMade   to last.',
    mainImage: '/api/media/images/2026/11/tee.webp',
    ratingAverage: 4.5,
    ratingCount: 12,
    ...overrides,
  }) as Product;

const build = (overrides: Partial<Product> = {}, extra: { inStock?: boolean; price?: number; sku?: string } = {}) =>
  buildProductStructuredData({ product: product(overrides), price: extra.price ?? 40, inStock: extra.inStock ?? true, sku: extra.sku ?? 'TEE-1', origin: 'https://shop.test' });

describe('buildProductStructuredData', () => {
  it('describes the product the way schema.org does, with absolute addresses', () => {
    const data = build();

    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Classic Tee',
      description: 'Soft cotton. Made to last.',
      image: ['https://shop.test/api/media/images/2026/11/tee.webp'],
      brand: { '@type': 'Brand', name: 'Nimbus' },
      sku: 'TEE-1',
    });
  });

  it('says what it costs and whether it can be bought', () => {
    expect(build()['offers']).toEqual({
      '@type': 'Offer',
      url: 'https://shop.test/product/p-1',
      priceCurrency: 'USD',
      price: '40.00',
      availability: 'https://schema.org/InStock',
    });
    expect(build({}, { inStock: false, price: 19.5 })['offers']).toMatchObject({ price: '19.50', availability: 'https://schema.org/OutOfStock' });
  });

  it('carries the stars and how many reviews they come from', () => {
    expect(build()['aggregateRating']).toEqual({ '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 12, bestRating: 5, worstRating: 1 });
  });

  it('has no stars at all when there are no reviews, since an empty rating is not allowed', () => {
    expect(build({ ratingAverage: 0, ratingCount: 0 })).not.toHaveProperty('aggregateRating');
  });

  it('leaves out what the product does not have', () => {
    const data = build({ brand: '', description: '  ', mainImage: '' }, { sku: '' });

    expect(data).not.toHaveProperty('brand');
    expect(data).not.toHaveProperty('description');
    expect(data).not.toHaveProperty('image');
    expect(data).not.toHaveProperty('sku');
  });

  it('cuts a very long description', () => {
    expect((build({ description: 'a'.repeat(900) })['description'] as string).length).toBe(500);
  });
});
