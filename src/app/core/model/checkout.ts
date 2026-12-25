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

export interface QuotePromo {
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discountAmount: number;
}

/**
 * A cart priced by the server. Prices, shipping and totals are never computed in the browser.
 */
export interface Quote {
  lines: QuoteLine[];
  itemTotal: number;
  promoDiscount: number;
  promo: QuotePromo | null;
  shippingCost: number;
  total: number;
  currency: string;
}

export interface CheckoutConfig {
  currency: string;
  /** `null` when the store does not give free shipping by purchase amount. */
  freeShippingThreshold: number | null;
  /** Public PayPal client id, or `null` when PayPal is not configured on the server. */
  paypalClientId: string | null;
  /** Whether the server has Binance Pay credentials, i.e. whether to offer it. */
  binanceEnabled: boolean;
  /** Where and how much to send by Pago Móvil, or `null` when the store does not offer it. */
  pagoMovil: PagoMovilConfig | null;
}

export interface PagoMovilConfig {
  bankCode: string;
  bankName: string;
  phone: string;
  document: string;
  /** Bolívares per dollar. */
  rate: number;
  rateUpdatedAt: string;
}

export interface PagoMovilOrderCommand {
  items: CartItem[];
  shipping: ShippingDetails;
  reference: string;
  bankCode: string;
  phone: string;
  promoCode?: string;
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
  promoCode?: string;
}

export type BinancePaymentCommand = PaypalPaymentCommand;

export interface PaypalPaymentCommand {
  items: CartItem[];
  shipping: ShippingDetails;
  promoCode?: string;
}
