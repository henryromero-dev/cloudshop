import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;

  const open = async (passwordReset: boolean) => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { config: () => of({ captchaSiteKey: null, textCaptcha: false, passwordReset }), login: () => of({}) } },
      ],
    });
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const forgot = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.auth-page__forgot');

  beforeEach(() => TestBed.resetTestingModule());

  it('offers to recover a forgotten password when the store can send the code', async () => {
    await open(true);

    expect(forgot()?.getAttribute('href')).toBe('/forgot-password');
    expect(forgot()?.textContent).toContain('auth.login.forgot');
  });

  it('does not offer it when there is no way to send the code', async () => {
    await open(false);

    expect(forgot()).toBeNull();
  });

  it('puts the option after the password and before the button', async () => {
    await open(true);
    const root = fixture.nativeElement as HTMLElement;

    const password = root.querySelector('input[formControlName="password"]')!;
    const submit = root.querySelector('button[type="submit"]')!;
    expect(password.compareDocumentPosition(forgot()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(forgot()!.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has an eye in the password field, to see what is typed', async () => {
    await open(false);
    const root = fixture.nativeElement as HTMLElement;
    const password = root.querySelector<HTMLInputElement>('input[formControlName="password"]')!;
    const eye = root.querySelector<HTMLButtonElement>('cs-password-toggle button')!;

    expect(password.type).toBe('password');
    eye.click();
    fixture.detectChanges();

    expect(password.type).toBe('text');
  });
});
