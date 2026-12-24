/** Store-wide parameters the owner edits from the back office. `null` means "not set". */
export interface Settings {
  /** Where the owner is told about every new purchase. Not set = no notification. */
  orderNotificationEmail: string | null;
}

/** The account customers send Pago Móvil payments to. Each field not set is `null`; all three are needed to offer the method. */
export interface PagoMovilAccount {
  bankCode: string | null;
  phone: string | null;
  document: string | null;
}

/** Shipping cost of a parcel weighing up to `upToKg`. */
export interface ShippingRate {
  upToKg: number;
  cost: number;
}

/** How the server charges shipping: by the weight of the parcel, and free from a purchase amount when that is on. */
export interface ShippingPolicy {
  rates: ShippingRate[];
  /** Charged above the heaviest rate, or for any weight while there are no rates. */
  overCost: number;
  freeFromEnabled: boolean;
  freeFrom: number;
}
