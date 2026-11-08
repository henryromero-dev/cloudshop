/** Store-wide parameters the owner edits from the back office. `null` means "not set". */
export interface Settings {
  /** Where the owner is told about every new purchase. Not set = no notification. */
  orderNotificationEmail: string | null;
}
