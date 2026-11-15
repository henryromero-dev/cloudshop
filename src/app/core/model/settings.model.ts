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
