import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ContactInfo, ContentOverrides, NO_CONTACT, NO_SOCIAL_LINKS, SocialLinks } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';
import { ContentStore } from './content.store';

const INSTAGRAM: SocialLinks = { ...NO_SOCIAL_LINKS, instagram: 'https://instagram.com/baddies' };

class FakeContentRepository extends ContentRepository {
  public texts: Observable<ContentOverrides> = of({ es: { 'public.announcement': 'Hola' } });
  public links: Observable<SocialLinks> = of(INSTAGRAM);
  public contact: Observable<ContactInfo> = of({ ...NO_CONTACT, email: 'hola@baddies.com' });
  public maintenance: Observable<boolean> = of(false);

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
  public getContact() {
    return this.contact;
  }
  public saveContact(contact: ContactInfo) {
    return of(contact);
  }
  public getMaintenance() {
    return this.maintenance;
  }
  public saveMaintenance(enabled: boolean) {
    return of(enabled);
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

  it('loads the contact details, falls back to none when they cannot be read, and shows the ones just saved', async () => {
    await firstValueFrom(store.load());
    expect(store.contact()).toEqual({ email: 'hola@baddies.com', phone: null });

    repository.contact = throwError(() => new Error('down'));
    await firstValueFrom(store.load());
    expect(store.contact()).toEqual(NO_CONTACT);

    await firstValueFrom(store.saveContact({ email: null, phone: '+58 412 555 0000' }));
    expect(store.contact()).toEqual({ email: null, phone: '+58 412 555 0000' });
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

  it('knows whether the site is under construction, and starts open', async () => {
    expect(store.maintenance()).toBe(false);

    repository.maintenance = of(true);
    await firstValueFrom(store.load());

    expect(store.maintenance()).toBe(true);
  });

  it('keeps the site open when the mode cannot be read, so a failed request never locks customers out', async () => {
    repository.maintenance = throwError(() => new Error('down'));

    await firstValueFrom(store.load());

    expect(store.maintenance()).toBe(false);
    expect(store.overrides().es?.['public.announcement']).toBe('Hola');
  });

  it('shows the mode the admin just saved without reloading', async () => {
    await firstValueFrom(store.saveMaintenance(true));
    expect(store.maintenance()).toBe(true);

    await firstValueFrom(store.saveMaintenance(false));
    expect(store.maintenance()).toBe(false);
  });

  it('shows the links the admin just saved without reloading', async () => {
    const saved: SocialLinks = { ...NO_SOCIAL_LINKS, tiktok: 'https://tiktok.com/@baddies' };

    await firstValueFrom(store.saveSocialLinks(saved));

    expect(store.socialLinks()).toEqual(saved);
  });
});
