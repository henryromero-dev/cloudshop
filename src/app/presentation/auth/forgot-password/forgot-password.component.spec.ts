import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { ForgotPasswordComponent, RESEND_SECONDS } from './forgot-password.component';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let requestPasswordReset: ReturnType<typeof vi.fn>;
  let resetPassword: ReturnType<typeof vi.fn>;
  let passwordReset: boolean;

  const html = () => fixture.nativeElement as HTMLElement;
  const open = async () => {
    fixture = TestBed.createComponent(ForgotPasswordComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const field = (name: string) => html().querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
  const type = (name: string, value: string) => {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = () => html().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const askFor = (login = 'ana@example.com') => {
    type('login', login);
    submit().click();
    fixture.detectChanges();
  };
  const fillReset = (code = '042917', next = 'brand-new-pass', confirm = next) => {
    type('code', code);
    type('newPassword', next);
    type('confirmPassword', confirm);
  };
  const problem = (code: string) => new HttpErrorResponse({ status: 422, error: { code, status: 422, title: 'x' } });
  const link = (text: string) => Array.from(html().querySelectorAll<HTMLButtonElement>('.forgot__link')).find((button) => button.textContent?.includes(text))!;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    passwordReset = true;
    requestPasswordReset = vi.fn(() => of(undefined));
    resetPassword = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: { config: () => of({ captchaSiteKey: null, textCaptcha: false, passwordReset }), requestPasswordReset, resetPassword },
        },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  describe('when the store cannot send the code', () => {
    it('says so, with a way back, instead of promising a code', async () => {
      passwordReset = false;
      await open();

      expect(html().querySelector('[role="alert"]')?.textContent).toContain('auth.forgot.unavailable');
      expect(html().querySelector('form')).toBeNull();
      expect(html().querySelector('a[href="/login"]')).not.toBeNull();
    });
  });

  describe('asking for the code', () => {
    it('starts by asking for the email or username, with the way back to the login', async () => {
      await open();

      expect(field('login')).not.toBeNull();
      expect(html().querySelector('.auth-page__back')?.getAttribute('href')).toBe('/login');
    });

    it('needs something typed before it asks', async () => {
      await open();

      submit().click();
      fixture.detectChanges();

      expect(requestPasswordReset).not.toHaveBeenCalled();
    });

    it('asks for the code with what was typed, trimmed, and goes on to where it is entered', async () => {
      await open();

      askFor('  ana@example.com ');

      expect(requestPasswordReset).toHaveBeenCalledWith('ana@example.com');
      expect(field('code')).not.toBeNull();
      expect(html().textContent).toContain('auth.forgot.code_hint');
    });

    it('does not move on when the request fails', async () => {
      requestPasswordReset.mockReturnValue(throwError(() => new Error('down')));
      await open();

      askFor();

      expect(field('login')).not.toBeNull();
      expect(html().querySelector('input[formControlName="code"]')).toBeNull();
    });
  });

  describe('entering the code', () => {
    beforeEach(async () => {
      await open();
      askFor();
    });

    it('takes only digits, up to six, whatever is typed or pasted', () => {
      type('code', '04 29-17abc99');

      expect(field('code').value).toBe('042917');
    });

    it('asks the browser for the one time code, and as numbers', () => {
      expect(field('code').autocomplete).toBe('one-time-code');
      expect(field('code').getAttribute('inputmode')).toBe('numeric');
    });

    it.each([
      ['a code with fewer than six digits', '04291', 'brand-new-pass', 'brand-new-pass'],
      ['a new password that is too short', '042917', 'short', 'short'],
      ['a confirmation that is not the same', '042917', 'brand-new-pass', 'brand-new-pasS'],
    ])('is not sent with %s', (_label, code, next, confirm) => {
      fillReset(code, next, confirm);

      submit().click();
      fixture.detectChanges();

      expect(resetPassword).not.toHaveBeenCalled();
    });

    it('sends the account, the code and the new password, and says it was changed', () => {
      fillReset();

      submit().click();
      fixture.detectChanges();

      expect(resetPassword).toHaveBeenCalledWith({ login: 'ana@example.com', code: '042917', newPassword: 'brand-new-pass' });
      expect(html().textContent).toContain('auth.forgot.done_title');
      expect(html().querySelector('a[href="/login"]')).not.toBeNull();
      expect(html().querySelector('form')).toBeNull();
    });

    it('says the code is not right, under the code, and keeps what was typed', () => {
      resetPassword.mockReturnValue(throwError(() => problem('invalid_reset_code')));
      fillReset();

      submit().click();
      fixture.detectChanges();

      expect(html().textContent).toContain('auth.forgot.code_invalid');
      expect(html().textContent).not.toContain('auth.forgot.done_title');
      expect(field('newPassword').value).toBe('brand-new-pass');
    });

    it('takes the message away when the code is typed again', () => {
      resetPassword.mockReturnValue(throwError(() => problem('invalid_reset_code')));
      fillReset();
      submit().click();
      fixture.detectChanges();

      type('code', '042918');

      expect(html().querySelector('.auth-page__error')).toBeNull();
    });

    it('has an eye in each password field, which show and hide that field only', () => {
      const eyes = Array.from(html().querySelectorAll<HTMLButtonElement>('button[aria-pressed]'));
      expect(eyes).toHaveLength(2);

      eyes[0].click();
      fixture.detectChanges();

      expect(field('newPassword').type).toBe('text');
      expect(field('confirmPassword').type).toBe('password');
      expect(eyes[0].getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('asking for another code', () => {
    beforeEach(async () => {
      await open();
      askFor();
    });

    it('cannot be done at once: the API makes the customer wait a minute, and the button counts down', () => {
      expect(link('auth.forgot.resend').disabled).toBe(true);

      vi.advanceTimersByTime((RESEND_SECONDS - 1) * 1000);
      fixture.detectChanges();
      expect(link('auth.forgot.resend').disabled).toBe(true);

      vi.advanceTimersByTime(1000);
      fixture.detectChanges();
      expect(link('auth.forgot.resend').disabled).toBe(false);
    });

    it('sends it to the same account, says so, and starts the wait again', () => {
      vi.advanceTimersByTime(RESEND_SECONDS * 1000);
      fixture.detectChanges();
      requestPasswordReset.mockClear();

      link('auth.forgot.resend').click();
      fixture.detectChanges();

      expect(requestPasswordReset).toHaveBeenCalledWith('ana@example.com');
      expect(html().querySelector('.forgot__notice')?.textContent).toContain('auth.forgot.resent');
      expect(link('auth.forgot.resend').disabled).toBe(true);
    });

    it('goes back to the first step to use another account', () => {
      link('auth.forgot.other_account').click();
      fixture.detectChanges();

      expect(field('login')).not.toBeNull();
      expect(html().querySelector('input[formControlName="code"]')).toBeNull();
    });
  });
});
