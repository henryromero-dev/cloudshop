import { MenuPreferences } from '../model/menu-preferences.model';

/** Where the back-office sidebar's layout choices are remembered on this device. */
export abstract class MenuPreferencesStoragePort {
  abstract read(): MenuPreferences;
  abstract write(preferences: MenuPreferences): void;
}
