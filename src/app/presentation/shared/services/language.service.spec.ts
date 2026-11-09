import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService } from './language.service';

describe('LanguageService.restore', () => {
  let transloco: TranslocoService;
  let language: LanguageService;

  const browserLanguage = (value: string) => vi.stubGlobal('navigator', { language: value });

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { es: {}, en: {}, fr: {}, pt: {} },
          translocoConfig: { availableLangs: ['es', 'en', 'fr', 'pt'], defaultLang: 'es' },
        }),
      ],
    });
    transloco = TestBed.inject(TranslocoService);
    language = TestBed.inject(LanguageService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('stays in Spanish for a visitor whose browser is in English, with nothing chosen yet', () => {
    browserLanguage('en-US');

    language.restore();

    expect(transloco.getActiveLang()).toBe('es');
  });

  it('stays in Spanish whatever other language the browser asks for', () => {
    for (const code of ['fr-FR', 'pt-BR', 'de-DE']) {
      browserLanguage(code);
      language.restore();
      expect(transloco.getActiveLang(), code).toBe('es');
    }
  });

  it('uses the language the visitor picked with the switcher', () => {
    browserLanguage('en-US');
    language.set('fr');
    transloco.setActiveLang('es');

    language.restore();

    expect(transloco.getActiveLang()).toBe('fr');
  });

  it('ignores a stored value that is not one of the store languages', () => {
    localStorage.setItem('baddies.lang', 'xx');

    language.restore();

    expect(transloco.getActiveLang()).toBe('es');
  });
});
