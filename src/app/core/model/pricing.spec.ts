import { describe, expect, it } from 'vitest';
import { calculateItemTotal, calculateOrderTotals, finalPrice, grossPrice } from './pricing';
import { OrderItem } from './sales.model';

const item = (overrides: Partial<OrderItem> = {}): OrderItem => ({
  variantId: 'v1',
  name: 'Tee',
  sku: 'SKU',
  image: '',
  quantity: 2,
  price: 100,
  discount: 10,
  tax: 10,
  total: 0,
  ...overrides,
});

describe('pricing', () => {
  it('adds tax to produce the gross price', () => {
    expect(grossPrice({ price: 100, tax: 10 })).toBe(110);
  });

  it('applies the discount after tax for the final price', () => {
    expect(finalPrice({ price: 100, tax: 10, discount: 50 })).toBe(55);
  });

  it('calculates an item total with discount, tax and quantity', () => {
    expect(calculateItemTotal(item())).toBe(198);
  });

  it('calculates the order totals', () => {
    const totals = calculateOrderTotals([item(), item({ variantId: 'v2', quantity: 1, discount: 0 })]);
    expect(totals).toEqual({ subtotal: 300, discount: 20, tax: 28, total: 308 });
  });
});
