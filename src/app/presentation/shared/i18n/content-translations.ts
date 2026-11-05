import { Injectable, effect, inject, untracked } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { filter } from 'rxjs';
import { ContentStore } from '../../../application/state/content.store';
import { EDITABLE_CONTENT_KEYS } from '../../../core/model/content.model';

/**
 * Lays the customized texts over the translations that ship with the app.
 *
 * Every `| transloco` in the templates keeps working untouched: an edited text simply replaces the translation
 * of its key for that language. The original text of each key is remembered so it can be restored and shown in the editor.
 */
@Injectable({ providedIn: 'root' })
export class ContentTranslations {
  private readonly transloco = inject(TranslocoService);
  private readonly store = inject(ContentStore);
  /** language -> key -> the text that ships with the app */
  private readonly shipped = new Map<string, Map<string, string | undefined>>();

  constructor() {
    // A language file that finishes loading later (the visitor switches language) also gets its customized texts.
    this.transloco.events$
      .pipe(filter((event) => event.type === 'translationLoadSuccess'))
      .subscribe((event) => this.apply(event.payload.langName));

    effect(() => {
      this.store.overrides();
      untracked(() => this.applyLoaded());
    });
  }

  /** The text that ships with the app (before any customization). Empty if that language is not loaded yet. */
  public defaultText(lang: string, key: string): string {
    return this.shipped.get(lang)?.get(key) ?? '';
  }

  /** Applies the customized texts to every language that is already loaded. Call after loading them. */
  public applyLoaded(): void {
    for (const lang of this.transloco.getAvailableLangs().map((item) => (typeof item === 'string' ? item : item.id))) {
      this.apply(lang);
    }
  }

  private apply(lang: string): void {
    const translation = this.transloco.getTranslation(lang) as Record<string, string> | undefined;
    if (!translation || !Object.keys(translation).length) {
      return;
    }
    const shipped = this.shipped.get(lang) ?? new Map<string, string | undefined>();
    const custom = this.store.overrides()[lang as keyof ReturnType<typeof this.store.overrides>] ?? {};

    const patch: Record<string, string> = {};
    for (const key of EDITABLE_CONTENT_KEYS) {
      if (!shipped.has(key)) {
        shipped.set(key, translation[key]);
      }
      const text = custom[key] ?? shipped.get(key);
      if (text !== undefined) {
        patch[key] = text;
      }
    }
    this.shipped.set(lang, shipped);
    // Only the language on screen needs to redraw.
    this.transloco.setTranslation(patch, lang, { merge: true, emitChange: lang === this.transloco.getActiveLang() });
  }
}
