import { OrderItem } from './sales.model';

/** What the API accepts for a line of an order (`AdminOrderItemDto`). */
export const MAX_ITEM_QUANTITY = 10_000;

export interface ItemIssues {
  quantity: boolean;
  discount: boolean;
  tax: boolean;
}

const isPercent = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 100 && Math.round(value * 100) / 100 === value;

export function itemIssues(item: Pick<OrderItem, 'quantity' | 'discount' | 'tax'>): ItemIssues {
  return {
    quantity: !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_ITEM_QUANTITY,
    discount: !isPercent(item.discount),
    tax: !isPercent(item.tax),
  };
}

export const hasIssues = (issues: ItemIssues): boolean => issues.quantity || issues.discount || issues.tax;
