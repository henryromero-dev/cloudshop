import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';

export const AVAILABLE_LANGUAGES = ['en', 'es', 'pt', 'fr'] as const;
export type AppLanguage = (typeof AVAILABLE_LANGUAGES)[number];

const STORAGE_KEY = 'baddies.lang';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  public readonly languages = AVAILABLE_LANGUAGES;
  public readonly active = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  constructor() {
    // Screen readers and browsers pick pronunciation and hyphenation from <html lang>.
    this.transloco.langChanges$.subscribe((lang) => (this.document.documentElement.lang = lang));
  }

  /**
   * The language the visitor picked with the language switcher, if any. Otherwise the store stays in its own language
   * (Spanish, the default): the browser's language is deliberately NOT used, because the store sells in Venezuela and
   * a visitor whose browser is set to English would otherwise see the whole shop switch away from Spanish.
   */
  public restore(): void {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }
    if (stored && (AVAILABLE_LANGUAGES as readonly string[]).includes(stored)) {
      this.transloco.setActiveLang(stored);
    }
  }

  public set(lang: string): void {
    this.transloco.setActiveLang(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      return;
    }
  }
}
