import { describe, expect, it } from 'vitest';
import { canMoveTo, isFinal, itemsEditable, nextStatuses } from './order-status';
import { OrderStatus } from './sales.model';

describe('canMoveTo', () => {
  it('lets an order move forward, skipping steps when the store settled things outside the system', () => {
    expect(canMoveTo(OrderStatus.Pending, OrderStatus.Paid)).toBe(true);
    expect(canMoveTo(OrderStatus.Pending, OrderStatus.Shipped)).toBe(true);
    expect(canMoveTo(OrderStatus.Paid, OrderStatus.Delivered)).toBe(true);
  });

  it('never moves backwards', () => {
    expect(canMoveTo(OrderStatus.Paid, OrderStatus.Pending)).toBe(false);
    expect(canMoveTo(OrderStatus.Shipped, OrderStatus.Paid)).toBe(false);
  });

  it('can be cancelled until it is delivered, and then nothing changes anymore', () => {
    expect(canMoveTo(OrderStatus.Pending, OrderStatus.Cancelled)).toBe(true);
    expect(canMoveTo(OrderStatus.Shipped, OrderStatus.Cancelled)).toBe(true);
    expect(canMoveTo(OrderStatus.Delivered, OrderStatus.Cancelled)).toBe(false);
    expect(canMoveTo(OrderStatus.Cancelled, OrderStatus.Pending)).toBe(false);
  });

  it('allows saving an order without changing its status', () => {
    expect(canMoveTo(OrderStatus.Delivered, OrderStatus.Delivered)).toBe(true);
    expect(canMoveTo(OrderStatus.Cancelled, OrderStatus.Cancelled)).toBe(true);
  });
});

describe('nextStatuses', () => {
  it.each([
    [OrderStatus.Pending, [OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Cancelled]],
    [OrderStatus.Paid, [OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Cancelled]],
    [OrderStatus.Shipped, [OrderStatus.Delivered, OrderStatus.Cancelled]],
    [OrderStatus.Delivered, []],
    [OrderStatus.Cancelled, []],
  ])('offers from %s only what the API accepts, with cancelling last', (from, expected) => {
    expect(nextStatuses(from)).toEqual(expected);
  });

  it('never offers a status the API would refuse', () => {
    for (const from of Object.values(OrderStatus)) {
      for (const to of nextStatuses(from)) {
        expect(canMoveTo(from, to)).toBe(true);
      }
    }
  });
});

describe('isFinal', () => {
  it('is true for the two statuses nothing can leave', () => {
    expect(Object.values(OrderStatus).filter(isFinal)).toEqual([OrderStatus.Delivered, OrderStatus.Cancelled]);
  });
});

describe('itemsEditable', () => {
  it('is true only while the order is pending', () => {
    expect(Object.values(OrderStatus).filter(itemsEditable)).toEqual([OrderStatus.Pending]);
  });
});
