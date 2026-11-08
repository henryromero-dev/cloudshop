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
  /** Whether the server has Binance Pay credentials, i.e. whether to offer it. */
  binanceEnabled: boolean;
}

export interface BinancePayment {
  /** Identifies the payment when the customer comes back from Binance. */
  reference: string;
  /** Binance's page where the customer pays. */
  checkoutUrl: string;
  amount: number;
  currency: string;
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

export type BinancePaymentCommand = PaypalPaymentCommand;

export interface PaypalPaymentCommand {
  items: CartItem[];
  shipping: ShippingDetails;
}
