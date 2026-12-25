import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Profile } from '../../../core/model/profile.model';
import { AuthRepository } from '../../../core/ports/auth.repository';
import { ProfileRepository } from '../../../core/ports/profile.repository';
import { SessionStoragePort } from '../../../core/ports/token-storage.port';
import { NotificationService } from '../../shared/services/notification.service';
import { ProfileComponent } from './profile.component';

const session = { accessToken: 't', user: { id: 'u1', username: 'ana', displayName: 'Ana', email: 'ana@example.com', role: 'customer' as const } };

const typed: Profile = {
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Lopez',
  phone: '555 1234',
  documentId: 'V12345678',
  address: 'Av. Principal 1',
  city: 'Caracas',
  state: 'Distrito Capital',
  zip: '1010',
  country: 'VE',
};

describe('ProfileComponent', () => {
  let save: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;

  let stored: Profile;

  const open = async () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    stored = { ...typed, firstName: '', phone: '' };
    save = vi.fn((profile: Profile) => of(profile));
    success = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: AuthRepository, useValue: {} },
        { provide: SessionStoragePort, useValue: { read: () => session, write: () => undefined, clear: () => undefined, onExternalChange: () => () => undefined } },
        { provide: ProfileRepository, useValue: { get: () => of(stored), save } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
      ],
    });
  });

  it('saves what the customer typed when the save button is pressed', async () => {
    const fixture = await open();
    fixture.componentInstance.details.setValue(typed);
    fixture.componentInstance.details.markAsDirty();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(save).toHaveBeenCalledWith(typed);
    expect(success).toHaveBeenCalledWith('public.profile.saved');
  });

  it('needs a state before it can be saved', async () => {
    const fixture = await open();
    fixture.componentInstance.details.setValue({ ...typed, state: '' });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(save).not.toHaveBeenCalled();
  });

  it('needs a valid documentId before it can be saved', async () => {
    const fixture = await open();
    fixture.componentInstance.details.setValue({ ...typed, documentId: '' });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(save).not.toHaveBeenCalled();
  });

  it('shows and saves Venezuela even for details saved when other countries were allowed', async () => {
    stored = { ...typed, country: 'US', state: '' };
    const fixture = await open();
    expect(fixture.componentInstance.details.controls.country.value).toBe('VE');

    fixture.componentInstance.details.patchValue({ state: 'Zulia' });
    fixture.componentInstance.details.markAsDirty();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(save).toHaveBeenCalledWith({ ...typed, state: 'Zulia', country: 'VE' });
  });

  it('does not call the API while the form is incomplete', async () => {
    const fixture = await open();

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(save).not.toHaveBeenCalled();
  });

  describe('the save button and leaving', () => {
    const button = (fixture: Awaited<ReturnType<typeof open>>) => fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;

    it('is off until something is changed, even if what was saved is complete', async () => {
      stored = { ...typed };
      const fixture = await open();

      expect(button(fixture).disabled).toBe(true);
      expect(fixture.componentInstance.hasUnsaved()).toBe(false);
    });

    it('turns on with a valid change, and asks before leaving with it unsaved', async () => {
      stored = { ...typed };
      const fixture = await open();
      fixture.componentInstance.details.controls.city.setValue('Maracaibo');
      fixture.componentInstance.details.markAsDirty();
      fixture.detectChanges();

      expect(button(fixture).disabled).toBe(false);
      expect(fixture.componentInstance.hasUnsaved()).toBe(true);
    });

    it('stays off while the change leaves something required empty', async () => {
      stored = { ...typed };
      const fixture = await open();
      fixture.componentInstance.details.controls.firstName.setValue('');
      fixture.componentInstance.details.markAsDirty();
      fixture.detectChanges();

      expect(button(fixture).disabled).toBe(true);
    });

    it('goes back to off, with nothing left to ask about, once saved', async () => {
      stored = { ...typed };
      const fixture = await open();
      fixture.componentInstance.details.controls.city.setValue('Maracaibo');
      fixture.componentInstance.details.markAsDirty();
      fixture.detectChanges();

      fixture.componentInstance.save();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(save).toHaveBeenCalledOnce();
      expect(button(fixture).disabled).toBe(true);
      expect(fixture.componentInstance.hasUnsaved()).toBe(false);
    });

    it('says what the screen is for with the hint style of the rest of the app', async () => {
      const fixture = await open();

      expect(fixture.nativeElement.querySelector('.profile__subtitle')?.classList.contains('hint')).toBe(true);
    });

    it('has the security section, with the form to change the password, below the details', async () => {
      const fixture = await open();

      const section = fixture.nativeElement.querySelector('.profile__security cs-password-form, cs-password-form.profile__security');
      expect(section).not.toBeNull();
      expect(section.querySelector('input[autocomplete="current-password"]')).not.toBeNull();
      const root = fixture.nativeElement as HTMLElement;
      expect(root.querySelector('.profile__form')?.compareDocumentPosition(section) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
  });
});
