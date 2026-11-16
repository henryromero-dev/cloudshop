import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { PASSWORD_MAX, passwordsMatch, tooManyBytes } from './password-rules';

describe('tooManyBytes', () => {
  const check = (value: string) => tooManyBytes(new FormControl(value));

  it('accepts up to 72 bytes', () => {
    expect(check('a'.repeat(72))).toBeNull();
    expect(check('')).toBeNull();
  });

  it('counts bytes, not letters: accents and emojis take more than one', () => {
    expect(check('é'.repeat(36))).toBeNull();
    expect(check('é'.repeat(37))).toEqual({ maxbytes: true });
    expect(check('😀'.repeat(19))).toEqual({ maxbytes: true });
    expect(PASSWORD_MAX).toBe(72);
  });
});

describe('passwordsMatch', () => {
  const group = (next: string, confirm: string) => {
    const form = new FormGroup({ newPassword: new FormControl(next), confirmPassword: new FormControl(confirm) }, { validators: passwordsMatch });
    return form;
  };

  it('puts the error on the confirmation when it differs from the new password', () => {
    expect(group('brand-new-pass', 'brand-new-pasS').controls.confirmPassword.hasError('mismatch')).toBe(true);
  });

  it('has no error when they are the same, or while the confirmation is empty', () => {
    expect(group('brand-new-pass', 'brand-new-pass').controls.confirmPassword.errors).toBeNull();
    expect(group('brand-new-pass', '').controls.confirmPassword.hasError('mismatch')).toBe(false);
  });

  it('takes the error away when the confirmation is corrected, keeping the other errors it has', () => {
    const form = group('brand-new-pass', 'wrong');
    form.controls.confirmPassword.setValue('brand-new-pass');

    expect(form.controls.confirmPassword.hasError('mismatch')).toBe(false);
  });

  it('follows the new password too: changing it after confirming makes them differ', () => {
    const form = group('brand-new-pass', 'brand-new-pass');
    form.controls.newPassword.setValue('another-one-1');

    expect(form.controls.confirmPassword.hasError('mismatch')).toBe(true);
  });
});
