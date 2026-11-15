import { OrderStatus } from './sales.model';

/** The steps of an order that goes well, in order. Cancelled is outside of them. */
export const ORDER_STEPS = [OrderStatus.Pending, OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered] as const;

const PROGRESS: Partial<Record<OrderStatus, number>> = {
  [OrderStatus.Pending]: 0,
  [OrderStatus.Paid]: 1,
  [OrderStatus.Shipped]: 2,
  [OrderStatus.Delivered]: 3,
};

/** Delivered and cancelled orders are final: the API does not let them change anymore. */
export const isFinal = (status: OrderStatus): boolean => status === OrderStatus.Delivered || status === OrderStatus.Cancelled;

/**
 * Mirrors `canMoveTo` in the API's `orders/domain/order.ts`, which is what decides. Orders only move forward
 * (steps may be skipped) and can be cancelled until they are delivered. Keep both in sync.
 */
export function canMoveTo(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  if (isFinal(from)) return false;
  if (to === OrderStatus.Cancelled) return true;
  return (PROGRESS[to] ?? -1) > (PROGRESS[from] ?? -1);
}

/** What an order can become from where it is, in the order the actions are shown: the steps ahead, then cancelling. */
export const nextStatuses = (from: OrderStatus): OrderStatus[] =>
  [...ORDER_STEPS, OrderStatus.Cancelled].filter((to) => to !== from && canMoveTo(from, to));

/** The articles of an order can only be edited while it is pending (the API answers `order_locked` otherwise). */
export const itemsEditable = (status: OrderStatus): boolean => status === OrderStatus.Pending;
