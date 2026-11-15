import { Injectable } from '@angular/core';
import { DEFAULT_MENU_PREFERENCES, MenuPreferences } from '../../core/model/menu-preferences.model';
import { MenuPreferencesStoragePort } from '../../core/ports/menu-preferences-storage.port';

const STORAGE_KEY = 'baddies.backoffice.menu';

const isPreferences = (value: unknown): value is MenuPreferences => {
  const preferences = value as Partial<MenuPreferences> | null;
  return !!preferences && typeof preferences.compact === 'boolean';
};

@Injectable()
export class LocalMenuPreferencesStorage extends MenuPreferencesStoragePort {
  public read(): MenuPreferences {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      return isPreferences(parsed) ? parsed : DEFAULT_MENU_PREFERENCES;
    } catch {
      return DEFAULT_MENU_PREFERENCES;
    }
  }

  public write(preferences: MenuPreferences): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      return;
    }
  }
}
