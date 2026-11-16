import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../application/state/auth.store';
import { UnsavedChanges } from '../../../../application/state/unsaved-changes';
import { PasswordFormComponent } from './password-form.component';

describe('PasswordFormComponent', () => {
  let fixture: ComponentFixture<PasswordFormComponent>;
  let changePassword: ReturnType<typeof vi.fn>;

  const html = () => fixture.nativeElement as HTMLElement;
  const field = (name: string) => html().querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
  const submit = () => html().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (name: string, value: string) => {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  };
  const fill = (current = 'secret-pass-1', next = 'brand-new-pass', confirm = next) => {
    type('currentPassword', current);
    type('newPassword', next);
    type('confirmPassword', confirm);
  };
  const problem = (code: string) =>
    new HttpErrorResponse({ status: 422, error: { code, status: 422, title: 'x' } });

  beforeEach(() => {
    changePassword = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [{ provide: AuthStore, useValue: { changePassword } }],
    });
    fixture = TestBed.createComponent(PasswordFormComponent);
    fixture.detectChanges();
  });

  it('starts with the three fields hidden and nothing to send', () => {
    expect(['currentPassword', 'newPassword', 'confirmPassword'].map((name) => field(name).type)).toEqual(['password', 'password', 'password']);
    expect(submit().disabled).toBe(true);
    expect(TestBed.inject(UnsavedChanges).hasUnsaved()).toBe(false);
  });

  it('asks the browser to fill the current one and to suggest the new one', () => {
    expect(field('currentPassword').autocomplete).toBe('current-password');
    expect(field('newPassword').autocomplete).toBe('new-password');
    expect(field('confirmPassword').autocomplete).toBe('new-password');
  });

  it('can send it once the three are filled in properly', () => {
    fill();

    expect(submit().disabled).toBe(false);
  });

  it.each([
    ['a new one that is too short', 'secret-pass-1', 'short', 'short'],
    ['a new one that is longer than 72 characters', 'secret-pass-1', 'x'.repeat(73), 'x'.repeat(73)],
    ['a new one that is more than 72 bytes, with accents', 'secret-pass-1', 'é'.repeat(40), 'é'.repeat(40)],
    ['a confirmation that is not the same', 'secret-pass-1', 'brand-new-pass', 'brand-new-pasS'],
    ['a new one that is the same as the current one', 'secret-pass-1', 'secret-pass-1', 'secret-pass-1'],
    ['no current one', '', 'brand-new-pass', 'brand-new-pass'],
  ])('cannot be sent with %s', (_label, current, next, confirm) => {
    fill(current, next, confirm);

    expect(submit().disabled).toBe(true);
  });

  it('says what is wrong under the field, as it is typed', () => {
    fill('secret-pass-1', 'short', 'shorter');

    const text = html().textContent ?? '';
    expect(text).toContain('validation.length_between');
    expect(text).toContain('public.profile.password.mismatch');
  });

  it('says the new password has to be different when it is the same', () => {
    fill('secret-pass-1', 'secret-pass-1', 'secret-pass-1');

    expect(html().querySelector('.password__error')?.textContent).toContain('public.profile.password.unchanged');
  });

  it('has an eye in each of the three fields, which show and hide that field only', () => {
    const eyes = Array.from(html().querySelectorAll<HTMLButtonElement>('button[aria-pressed]'));
    expect(eyes).toHaveLength(3);

    eyes[1].click();
    fixture.detectChanges();

    expect(['currentPassword', 'newPassword', 'confirmPassword'].map((name) => field(name).type)).toEqual(['password', 'text', 'password']);
    expect(eyes[1].getAttribute('aria-pressed')).toBe('true');
    expect(eyes[1].getAttribute('aria-label')).toBe('password.hide');
  });

  it('puts the dots back once the password was changed, so the next one typed here is not on show', () => {
    fill();
    html().querySelectorAll<HTMLButtonElement>('button[aria-pressed]').forEach((eye) => eye.click());
    fixture.detectChanges();
    expect(field('newPassword').type).toBe('text');

    submit().click();
    fixture.detectChanges();

    expect(['currentPassword', 'newPassword', 'confirmPassword'].map((name) => field(name).type)).toEqual(['password', 'password', 'password']);
  });

  it('asks before leaving while something is typed, and not once it was sent', () => {
    fill();
    expect(TestBed.inject(UnsavedChanges).hasUnsaved()).toBe(true);

    submit().click();
    fixture.detectChanges();

    expect(TestBed.inject(UnsavedChanges).hasUnsaved()).toBe(false);
  });

  describe('sending it', () => {
    it('sends the current and the new one, says it was changed at the top, and empties the form', () => {
      fill('secret-pass-1', 'brand-new-pass');

      submit().click();
      fixture.detectChanges();

      expect(changePassword).toHaveBeenCalledWith({ currentPassword: 'secret-pass-1', newPassword: 'brand-new-pass' });
      expect(html().querySelector('.password__success')?.textContent).toContain('public.profile.password.changed');
      expect(field('currentPassword').value).toBe('');
      expect(field('newPassword').value).toBe('');
      expect(field('confirmPassword').value).toBe('');
      expect(submit().disabled).toBe(true);
    });

    it('leaves the empty fields as they were at the start, not in red as if it had failed', () => {
      fill();

      submit().click();
      fixture.detectChanges();

      expect(html().querySelector('.mat-form-field-invalid')).toBeNull();
      expect(html().querySelector('mat-error')).toBeNull();
      expect(html().querySelector('.password__error')).toBeNull();
      expect(html().querySelectorAll('input.ng-invalid.ng-touched')).toHaveLength(0);
    });

    it('takes the notice away when the customer starts typing again', () => {
      fill();
      submit().click();
      fixture.detectChanges();
      expect(html().querySelector('.password__success')).not.toBeNull();

      type('currentPassword', 'x');

      expect(html().querySelector('.password__success')).toBeNull();
    });

    it('does not say it was changed when it was not', () => {
      changePassword.mockReturnValue(throwError(() => problem('current_password_incorrect')));
      fill('not-the-one', 'brand-new-pass');

      submit().click();
      fixture.detectChanges();

      expect(html().querySelector('.password__success')).toBeNull();
    });

    it('does not send what is not valid, even if the form is submitted another way', () => {
      fill('secret-pass-1', 'short', 'short');

      fixture.componentInstance.save();

      expect(changePassword).not.toHaveBeenCalled();
    });

    it('says under the current password that it is not the right one, and keeps what was typed', () => {
      changePassword.mockReturnValue(throwError(() => problem('current_password_incorrect')));
      fill('not-the-one', 'brand-new-pass');

      submit().click();
      fixture.detectChanges();

      expect(html().textContent).toContain('public.profile.password.incorrect');
      expect(field('newPassword').value).toBe('brand-new-pass');
    });

    it('lets the customer try again with another current password after being told it was wrong', () => {
      changePassword.mockReturnValueOnce(throwError(() => problem('current_password_incorrect')));
      fill('not-the-one', 'brand-new-pass');
      submit().click();
      fixture.detectChanges();

      type('currentPassword', 'secret-pass-1');

      expect(html().textContent).not.toContain('public.profile.password.incorrect');
      expect(submit().disabled).toBe(false);
    });

    it('does not send twice while the first is on its way', () => {
      const answer = new (class {
        public subscribed = 0;
      })();
      changePassword.mockImplementation(() => {
        answer.subscribed++;
        return new Promise(() => undefined) as never;
      });
      fill();
      fixture.componentInstance.isSaving.set(true);

      fixture.componentInstance.save();

      expect(answer.subscribed).toBe(0);
    });
  });
});
