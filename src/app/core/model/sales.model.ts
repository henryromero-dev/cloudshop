import { AuditInfo } from './catalog.model';

export interface Customer extends AuditInfo {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  documentId: string;
  address: string;
  loyaltyPoints: number;
}

export type CustomerInput = Omit<Customer, keyof AuditInfo | 'id' | 'loyaltyPoints'> & {
  id?: string;
};

export const OrderStatus = {
  Pending: 'pending',
  Paid: 'paid',
  Shipped: 'shipped',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export interface OrderItem {
  variantId: string;
  productId?: string;
  name: string;
  sku: string;
  image: string;
  quantity: number;
  price: number;
  discount: number;
  tax: number;
  total: number;
}

export const PaymentMethod = {
  PayPal: 'paypal',
  Binance: 'binance',
  PagoMovil: 'pago_movil',
  Contact: 'contact',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const ContactChannel = {
  Email: 'email',
  Phone: 'phone',
  Whatsapp: 'whatsapp',
} as const;
export type ContactChannel = (typeof ContactChannel)[keyof typeof ContactChannel];

export interface ShippingDetails {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  documentId: string;
  address: string;
  city: string;
  /** One of the states of Venezuela. Empty only on records from before the field existed. */
  state: string;
  zip: string;
  country: string;
}

export interface OrderShipping {
  cost: number;
  details: ShippingDetails;
}

export interface PagoMovilPayment {
  /** Bolívares the customer has to send, fixed when the order was placed. */
  amountVes: number;
  /** Bolívares per dollar used for that amount. */
  rate: number;
  bankCode: string;
  /** Empty when the order is read with only its link (a guest). */
  phone: string;
}

export interface OrderPayment {
  method: PaymentMethod;
  transactionId: string | null;
  payerEmail: string | null;
  contactChannel: ContactChannel | null;
  pagoMovil?: PagoMovilPayment;
}

export interface OrderPromo {
  codeId: string | null;
  code: string;
  discount: number;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export interface Order extends AuditInfo, OrderTotals {
  id: string;
  number: string;
  customerId: string;
  /** The account that placed it; empty for a guest order, which has no chat. */
  userId?: string | null;
  status: OrderStatus;
  items: OrderItem[];
  promo?: OrderPromo;
  shipping?: OrderShipping;
  payment?: OrderPayment;
  /** True while the order holds units of stock. "Contact to pay" orders only do once the admin takes them. */
  stockReserved?: boolean;
}

export type OrderInput = Omit<Order, keyof AuditInfo | 'id' | 'number'> & { id?: string };

export interface OrderSummary {
  id: string;
  number: string;
  customerName: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  /** Placed while signed in: only those have a chat. */
  hasAccount: boolean;
  /** Messages from the customer waiting for an answer. */
  unreadMessages: number;
}

export interface CartLine {
  productId: string;
  variantId: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
}
