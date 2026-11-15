export interface MenuPreferences {
  /** Desktop only: the back-office sidebar shows icons without labels. */
  compact: boolean;
}

export const DEFAULT_MENU_PREFERENCES: MenuPreferences = { compact: false };
