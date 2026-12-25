import { describe, expect, it } from 'vitest';
import { OrderStatus } from '../../core/model/sales.model';
import { OrderDto, toOrder, toOrderBody } from './order.mapper';

const dto = (overrides: Partial<OrderDto> = {}): OrderDto => ({
  id: 'o-1',
  number: 'BD-1001',
  customerId: null,
  userId: null,
  status: OrderStatus.Pending,
  items: [{ id: 'i-1', variantId: null, name: 'Tee', sku: 'T', image: '', quantity: 1, price: 10, discount: 0, tax: 0, total: 10 }],
  subtotal: 10,
  discount: 0,
  tax: 0,
  total: 10,
  shipping: null,
  payment: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'admin',
  updatedBy: 'admin',
  ...overrides,
} as OrderDto);

describe('order mapper', () => {
  it('turns API nulls into the values the front end expects', () => {
    const order = toOrder(dto());

    expect(order.customerId).toBe('');
    expect(order.shipping).toBeUndefined();
    expect(order.payment).toBeUndefined();
    expect(order.items[0].variantId).toBe('');
  });

  it('keeps the product of a line, and has none when the variant is gone', () => {
    const base = dto().items[0];
    const order = toOrder(dto({ items: [{ ...base, variantId: 'v-1', productId: 'p-1' }, { ...base, productId: null }] }));

    expect(order.items[0].productId).toBe('p-1');
    expect(order.items[1].productId).toBeUndefined();
  });

  it('keeps shipping and payment when present', () => {
    const order = toOrder(
      dto({
        shipping: { cost: 5.99, details: { email: 'a@b.co', firstName: 'A', lastName: 'B', phone: '1', documentId: 'V12345678', address: 'x', city: 'y', state: 'Zulia', zip: 'z', country: 'VE' } },
        payment: { method: 'paypal', transactionId: 'TX', payerEmail: 'p@b.co', contactChannel: null },
      }),
    );
    expect(order.shipping?.cost).toBe(5.99);
    expect(order.payment?.transactionId).toBe('TX');
  });

  it('sends only what an admin edits: the server recomputes prices and totals', () => {
    const body = toOrderBody({
      customerId: 'c-1',
      status: OrderStatus.Paid,
      items: [{ variantId: 'v-1', name: 'Tee', sku: 'T', image: 'big', quantity: 2, price: 99, discount: 10, tax: 5, total: 999 }],
      subtotal: 1,
      discount: 1,
      tax: 1,
      total: 1,
    });

    expect(body).toEqual({
      customerId: 'c-1',
      status: 'paid',
      items: [{ variantId: 'v-1', quantity: 2, discount: 10, tax: 5 }],
    });
  });
});
