import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ContentOverrides, NO_SOCIAL_LINKS, SocialLinks } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';
import { ContentStore } from './content.store';

const INSTAGRAM: SocialLinks = { ...NO_SOCIAL_LINKS, instagram: 'https://instagram.com/baddies' };

class FakeContentRepository extends ContentRepository {
  public texts: Observable<ContentOverrides> = of({ es: { 'public.announcement': 'Hola' } });
  public links: Observable<SocialLinks> = of(INSTAGRAM);

  public getOverrides() {
    return this.texts;
  }
  public save() {
    return this.texts;
  }
  public getSocialLinks() {
    return this.links;
  }
  public saveSocialLinks(links: SocialLinks) {
    return of(links);
  }
}

describe('ContentStore', () => {
  let repository: FakeContentRepository;
  let store: ContentStore;

  beforeEach(() => {
    repository = new FakeContentRepository();
    TestBed.configureTestingModule({ providers: [{ provide: ContentRepository, useValue: repository }] });
    store = TestBed.inject(ContentStore);
  });

  it('starts with no customized text and no social link', () => {
    expect(store.overrides()).toEqual({});
    expect(store.socialLinks()).toEqual(NO_SOCIAL_LINKS);
  });

  it('loads the texts and the social links together', async () => {
    await firstValueFrom(store.load());

    expect(store.overrides().es?.['public.announcement']).toBe('Hola');
    expect(store.socialLinks()).toEqual(INSTAGRAM);
  });

  it('keeps the texts when only the social links cannot be read, and the other way round', async () => {
    repository.links = throwError(() => new Error('down'));
    await firstValueFrom(store.load());
    expect(store.overrides().es?.['public.announcement']).toBe('Hola');
    expect(store.socialLinks()).toEqual(NO_SOCIAL_LINKS);

    repository.links = of(INSTAGRAM);
    repository.texts = throwError(() => new Error('down'));
    await firstValueFrom(store.load());
    expect(store.overrides()).toEqual({});
    expect(store.socialLinks()).toEqual(INSTAGRAM);
  });

  it('shows the links the admin just saved without reloading', async () => {
    const saved: SocialLinks = { ...NO_SOCIAL_LINKS, tiktok: 'https://tiktok.com/@baddies' };

    await firstValueFrom(store.saveSocialLinks(saved));

    expect(store.socialLinks()).toEqual(saved);
  });
});
