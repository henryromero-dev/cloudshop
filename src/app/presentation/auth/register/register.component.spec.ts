import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRepository } from '../../../core/ports/auth.repository';
import { SessionStoragePort } from '../../../core/ports/token-storage.port';
import { RegisterComponent } from './register.component';

const session = {
  accessToken: 't',
  user: { id: 'u1', username: 'ana', displayName: 'Ana', email: '', role: 'customer' as const },
};

describe('RegisterComponent', () => {
  let register: ReturnType<typeof vi.fn>;
  let config: { captchaSiteKey: string | null; textCaptcha: boolean; passwordReset: boolean };

  const open = async () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  const fill = (fixture: Awaited<ReturnType<typeof open>>, acceptTerms: boolean) =>
    fixture.componentInstance.form.setValue({
      username: 'ana',
      displayName: '',
      email: '',
      password: 'secret-pass-1',
      acceptTerms,
    });

  const submit = async (fixture: Awaited<ReturnType<typeof open>>) => {
    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
  };

  beforeEach(() => {
    register = vi.fn(() => of(session));
    config = { captchaSiteKey: null, textCaptcha: false, passwordReset: false };
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        {
          provide: AuthRepository,
          useValue: {
            register,
            login: vi.fn(),
            getConfig: () => of(config),
            getTextCaptcha: () => of({ id: 'c1', image: 'data:image/svg+xml;base64,PHN2Zy8+' }),
          },
        },
        {
          provide: SessionStoragePort,
          useValue: {
            read: () => null,
            write: () => undefined,
            clear: () => undefined,
            onExternalChange: () => () => undefined,
          },
        },
      ],
    });
  });

  it('has an eye in the password field, to see what is typed', async () => {
    const fixture = await open();
    const root = fixture.nativeElement as HTMLElement;
    const password = root.querySelector<HTMLInputElement>('input[formControlName="password"]')!;

    expect(password.type).toBe('password');
    root.querySelector<HTMLButtonElement>('cs-password-toggle button')!.click();
    fixture.detectChanges();

    expect(password.type).toBe('text');
  });

  it('does not create the account until the terms are accepted, and says why', async () => {
    const fixture = await open();
    fill(fixture, false);

    await submit(fixture);
    fixture.detectChanges();

    expect(register).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('public.terms.accept_required');
  });

  it('creates the account once the terms are accepted, without sending the acceptance to the API', async () => {
    const fixture = await open();
    fill(fixture, true);

    await submit(fixture);

    expect(register).toHaveBeenCalledOnce();
    expect(register.mock.calls[0][0]).not.toHaveProperty('acceptTerms');
    expect(register.mock.calls[0][0]).toMatchObject({ username: 'ana', password: 'secret-pass-1' });
  });

  describe('typed-characters check', () => {
    const type = async (fixture: Awaited<ReturnType<typeof open>>, value: string) => {
      const input = fixture.nativeElement.querySelector(
        'cs-text-captcha input',
      ) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      fixture.detectChanges();
    };

    it('shows no picture while the API does not ask for one', async () => {
      const fixture = await open();
      expect(fixture.nativeElement.querySelector('cs-text-captcha')).toBeNull();
    });

    it('holds the submit button until something is typed, then sends the picture id with the answer', async () => {
      config = { captchaSiteKey: null, textCaptcha: true, passwordReset: false };
      const fixture = await open();
      fill(fixture, true);
      fixture.detectChanges();

      const button = fixture.nativeElement.querySelector(
        'button[type="submit"]',
      ) as HTMLButtonElement;
      expect(fixture.nativeElement.querySelector('cs-text-captcha img')).not.toBeNull();
      expect(button.disabled).toBe(true);

      await type(fixture, 'abc12');
      expect(button.disabled).toBe(false);

      await submit(fixture);
      expect(register.mock.calls[0][0]).toMatchObject({
        textCaptchaId: 'c1',
        textCaptchaAnswer: 'abc12',
      });
    });

    describe('as a fallback for Turnstile', () => {
      beforeEach(() => {
        config = { captchaSiteKey: 'site', textCaptcha: true, passwordReset: false };
      });

      it('stays hidden while Turnstile is the one doing the check', async () => {
        const fixture = await open();
        expect(fixture.nativeElement.querySelector('cs-text-captcha')).toBeNull();
      });

      it('appears when Turnstile fails to load, and then lets the visitor register without a token', async () => {
        const fixture = await open();
        fill(fixture, true);
        fixture.componentInstance.onCaptchaLoadFailed();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const button = fixture.nativeElement.querySelector(
          'button[type="submit"]',
        ) as HTMLButtonElement;
        expect(fixture.nativeElement.querySelector('cs-text-captcha')).not.toBeNull();
        expect(fixture.nativeElement.textContent).not.toContain('auth.register.captcha_load_error');
        expect(button.disabled).toBe(true);

        await type(fixture, 'abc12');
        await submit(fixture);
        expect(register.mock.calls[0][0]).toMatchObject({
          textCaptchaId: 'c1',
          textCaptchaAnswer: 'abc12',
        });
        expect(register.mock.calls[0][0].captchaToken).toBeUndefined();
      });

      it('appears when the server says Turnstile could not vouch for the visitor', async () => {
        register.mockReturnValueOnce(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 422,
                error: { statusCode: 422, code: 'text_captcha_required' },
              }),
          ),
        );
        const fixture = await open();
        fill(fixture, true);
        fixture.componentInstance.onCaptchaToken('tok');
        fixture.detectChanges();

        await submit(fixture);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.querySelector('cs-text-captcha')).not.toBeNull();
        expect(fixture.nativeElement.textContent).toContain('auth.register.text_captcha_needed');
      });
    });
  });
});
