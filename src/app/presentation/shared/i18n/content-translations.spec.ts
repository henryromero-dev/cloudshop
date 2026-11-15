import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ContentStore } from '../../../application/state/content.store';
import { ContactInfo, ContentLanguage, ContentOverrides, NO_CONTACT, NO_SOCIAL_LINKS, SocialLinks } from '../../../core/model/content.model';
import { ContentRepository } from '../../../core/ports/content.repository';
import { ContentTranslations } from './content-translations';

class FakeContentRepository extends ContentRepository {
  public saved: ContentOverrides = {};

  public getOverrides(): Observable<ContentOverrides> {
    return of(this.saved);
  }

  public save(key: string, lang: ContentLanguage, value: string): Observable<ContentOverrides> {
    const forLang = { ...(this.saved[lang] ?? {}) };
    if (value) forLang[key] = value;
    else delete forLang[key];
    this.saved = { ...this.saved, [lang]: forLang };
    return of(this.saved);
  }

  public getSocialLinks(): Observable<SocialLinks> {
    return of(NO_SOCIAL_LINKS);
  }

  public saveSocialLinks(links: SocialLinks): Observable<SocialLinks> {
    return of(links);
  }

  public getContact(): Observable<ContactInfo> {
    return of(NO_CONTACT);
  }

  public saveContact(contact: ContactInfo): Observable<ContactInfo> {
    return of(contact);
  }

  public getMaintenance(): Observable<boolean> {
    return of(false);
  }

  public saveMaintenance(enabled: boolean): Observable<boolean> {
    return of(enabled);
  }
}

describe('ContentTranslations', () => {
  let repository: FakeContentRepository;
  let transloco: TranslocoService;
  let store: ContentStore;
  let translations: ContentTranslations;

  beforeEach(() => {
    repository = new FakeContentRepository();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: { 'public.announcement': 'Free shipping', 'public.home.marquee': 'BADDIES', 'public.checkout.title': 'Checkout' },
            es: { 'public.announcement': 'Envío gratis', 'public.home.marquee': 'BADDIES', 'public.checkout.title': 'Pago' },
          },
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
      providers: [{ provide: ContentRepository, useValue: repository }],
    });
    transloco = TestBed.inject(TranslocoService);
    store = TestBed.inject(ContentStore);
    translations = TestBed.inject(ContentTranslations);
  });

  const load = async () => {
    await firstValueFrom(store.load());
    translations.applyLoaded();
    TestBed.tick();
  };

  it('shows the shipped texts when nothing was customized', async () => {
    await load();
    expect(transloco.translate('public.announcement')).toBe('Free shipping');
    expect(translations.defaultText('en', 'public.announcement')).toBe('Free shipping');
  });

  it('replaces a text for the language it was customized in, and only that one', async () => {
    repository.saved = { es: { 'public.announcement': 'Mensaje nuevo' } };
    await load();

    expect(transloco.translate('public.announcement', {}, 'es')).toBe('Mensaje nuevo');
    expect(transloco.translate('public.announcement', {}, 'en')).toBe('Free shipping');
  });

  it('never touches texts that are not editable', async () => {
    repository.saved = { en: { 'public.checkout.title': 'Hacked', 'public.home.marquee': 'NEW WORD' } as Record<string, string> };
    await load();

    expect(transloco.translate('public.checkout.title')).toBe('Checkout');
    expect(transloco.translate('public.home.marquee')).toBe('NEW WORD');
  });

  it('applies a text as soon as it is saved, and brings the original back when restored', async () => {
    await load();

    await firstValueFrom(store.save('public.announcement', 'en', 'Summer sale'));
    TestBed.tick();
    expect(transloco.translate('public.announcement')).toBe('Summer sale');
    // The original is still known, to show it in the editor and to restore it.
    expect(translations.defaultText('en', 'public.announcement')).toBe('Free shipping');

    await firstValueFrom(store.save('public.announcement', 'en', ''));
    TestBed.tick();
    expect(transloco.translate('public.announcement')).toBe('Free shipping');
  });

  it('keeps the shop on its default texts when the customized ones cannot be read', async () => {
    repository.getOverrides = () => throwError(() => new Error('api down'));
    await firstValueFrom(store.load());
    translations.applyLoaded();

    expect(transloco.translate('public.announcement')).toBe('Free shipping');
  });
});
