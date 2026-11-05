import { ContactChannel, ShippingDetails } from './sales.model';

export interface CartItem {
  variantId: string;
  quantity: number;
}

export interface QuoteLine {
  variantId: string;
  productId: string;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  quantity: number;
}

/**
 * A cart priced by the server. Prices, shipping and totals are never computed in the browser.
 */
export interface Quote {
  lines: QuoteLine[];
  itemTotal: number;
  shippingCost: number;
  total: number;
  currency: string;
}

export interface CheckoutConfig {
  currency: string;
  freeShippingThreshold: number;
  flatShippingCost: number;
  /** Public PayPal client id, or `null` when PayPal is not configured on the server. */
  paypalClientId: string | null;
}

export interface PaypalPayment {
  providerOrderId: string;
  amount: number;
  currency: string;
}

export interface ContactOrderCommand {
  items: CartItem[];
  shipping: ShippingDetails;
  contactChannel: ContactChannel;
}

export interface PaypalPaymentCommand {
  items: CartItem[];
  shipping: ShippingDetails;
}
