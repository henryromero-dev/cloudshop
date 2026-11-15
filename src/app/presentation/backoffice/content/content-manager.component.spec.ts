import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStore } from '../../../application/state/content.store';
import { ContactInfo, SocialLinks } from '../../../core/model/content.model';
import { ContentTranslations } from '../../shared/i18n/content-translations';
import { FormScreen, configureFormScreen, typeInto } from '../backoffice-form.testing';
import { ContentManagerComponent } from './content-manager.component';

describe('ContentManagerComponent', () => {
  let screen: FormScreen;
  let overrides: ReturnType<typeof signal<Record<string, Record<string, string>>>>;
  let maintenance: ReturnType<typeof signal<boolean>>;
  let saveContact: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<ContentManagerComponent>> => {
    const fixture = TestBed.createComponent(ContentManagerComponent);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<ContentManagerComponent>) => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    overrides = signal<Record<string, Record<string, string>>>({});
    maintenance = signal(false);
    saveContact = vi.fn(() => of(undefined));
    const store = {
      overrides: overrides.asReadonly(),
      maintenance: maintenance.asReadonly(),
      contact: signal<ContactInfo>({ email: 'hello@shop.test', phone: null }).asReadonly(),
      socialLinks: signal<SocialLinks>({ instagram: null, tiktok: null, facebook: null, pinterest: null }).asReadonly(),
      save: vi.fn(() => of(undefined)),
      saveContact,
      saveSocialLinks: vi.fn(() => of(undefined)),
      saveMaintenance: vi.fn(() => of(undefined)),
    };
    screen = configureFormScreen([
      { provide: ContentStore, useValue: store },
      { provide: ContentTranslations, useValue: { defaultText: (_lang: string, key: string) => `default of ${key}` } },
    ]);
  });

  it('has nothing to lose as it opens', async () => {
    await open();
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('has something to lose once the shop is switched to maintenance and not saved', async () => {
    const fixture = await open();

    const toggle = html(fixture).querySelector<HTMLInputElement>('mat-checkbox input')!;
    toggle.click();
    fixture.detectChanges();

    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });

  it('has something to lose once the contact details are edited, and no longer once they are saved', async () => {
    const fixture = await open();
    typeInto(html(fixture).querySelector<HTMLInputElement>('input[formControlName="phone"]')!, '+58 412 000 0000');
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(true);

    fixture.componentInstance.saveContact();
    await screen.settle();
    fixture.componentInstance.contactForm.markAsPristine();
    fixture.detectChanges();

    expect(saveContact).toHaveBeenCalledOnce();
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('has something to lose once a social address is typed', async () => {
    const fixture = await open();

    typeInto(html(fixture).querySelector<HTMLInputElement>('input[type="url"]')!, 'https://instagram.com/shop');
    fixture.detectChanges();

    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });

  it('has something to lose once a text differs from the saved one, in any language, and not when it is typed back', async () => {
    const fixture = await open();
    const key = 'public.announcement';

    fixture.componentInstance.edit(key, 'Envío gratis hoy');
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(true);

    fixture.componentInstance.edit(key, `default of ${key}`);
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('compares a text with what is saved for it, not with the default, when it was customized', async () => {
    const key = 'public.announcement';
    const fixture = await open();
    overrides.set({ [fixture.componentInstance.lang()]: { [key]: 'Texto propio' } });
    fixture.detectChanges();

    fixture.componentInstance.edit(key, 'Texto propio');
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(false);

    fixture.componentInstance.edit(key, 'Otro texto');
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });
});
