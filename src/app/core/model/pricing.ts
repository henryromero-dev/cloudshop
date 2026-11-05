import { Variant } from './catalog.model';
import { OrderItem, OrderTotals } from './sales.model';

const roundMoney = (value: number): number => Math.round(value * 100) / 100;

/**
 * Price with tax included, before discount.
 */
export function grossPrice(variant: Pick<Variant, 'price' | 'tax'>): number {
  return roundMoney(variant.price * (1 + variant.tax / 100));
}

/**
 * Price shown to the customer: tax included and discount applied.
 */
export function finalPrice(variant: Pick<Variant, 'price' | 'tax' | 'discount'>): number {
  return roundMoney(grossPrice(variant) * (1 - variant.discount / 100));
}

export function calculateItemTotal(
  item: Pick<OrderItem, 'price' | 'quantity' | 'discount' | 'tax'>,
): number {
  const discounted = item.price * (1 - item.discount / 100);
  return roundMoney(discounted * (1 + item.tax / 100) * item.quantity);
}

export function calculateOrderTotals(items: OrderItem[]): OrderTotals {
  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discount = items.reduce(
    (acc, item) => acc + item.price * item.quantity * (item.discount / 100),
    0,
  );
  const tax = items.reduce(
    (acc, item) =>
      acc + item.price * item.quantity * (1 - item.discount / 100) * (item.tax / 100),
    0,
  );
  return {
    subtotal: roundMoney(subtotal),
    discount: roundMoney(discount),
    tax: roundMoney(tax),
    total: roundMoney(subtotal - discount + tax),
  };
}
