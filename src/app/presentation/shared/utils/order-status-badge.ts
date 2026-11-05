import { OrderStatus } from '../../../core/model/sales.model';

export const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  [OrderStatus.Pending]: 'badge badge--warning',
  [OrderStatus.Paid]: 'badge badge--success',
  [OrderStatus.Shipped]: 'badge',
  [OrderStatus.Delivered]: 'badge badge--success',
  [OrderStatus.Cancelled]: 'badge badge--danger',
};
