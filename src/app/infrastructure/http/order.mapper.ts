import { Order, OrderInput, OrderItem, OrderPayment, OrderPromo, OrderShipping, OrderStatus } from '../../core/model/sales.model';

/**
 * Order as the API sends it: nullable where the front-end model uses optional fields or empty strings.
 */
export interface OrderDto extends Omit<Order, 'customerId' | 'promo' | 'shipping' | 'payment' | 'items'> {
  customerId: string | null;
  promo?: OrderPromo | null;
  shipping: OrderShipping | null;
  payment: OrderPayment | null;
  items: (Omit<OrderItem, 'variantId' | 'productId'> & { variantId: string | null; productId?: string | null })[];
}

export const toOrder = (dto: OrderDto): Order => ({
  ...dto,
  customerId: dto.customerId ?? '',
  promo: dto.promo ?? undefined,
  shipping: dto.shipping ?? undefined,
  payment: dto.payment ?? undefined,
  items: dto.items.map((item) => ({ ...item, variantId: item.variantId ?? '', productId: item.productId ?? undefined })),
});

/**
 * Admin order body. Totals and snapshot prices are recomputed by the server, so only what the admin edits is sent.
 */
export const toOrderBody = (input: OrderInput): { customerId: string; status: OrderStatus; items: object[] } => ({
  customerId: input.customerId,
  status: input.status,
  items: input.items.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
    discount: item.discount,
    tax: item.tax,
  })),
});
