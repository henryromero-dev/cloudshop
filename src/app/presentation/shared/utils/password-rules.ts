import { AbstractControl, ValidationErrors } from '@angular/forms';

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

/** The API hashes at most 72 bytes, so a password is counted in bytes (an accent or an emoji takes more than one). */
export const tooManyBytes = (control: AbstractControl): ValidationErrors | null =>
  new TextEncoder().encode(String(control.value ?? '')).length > PASSWORD_MAX ? { maxbytes: true } : null;

/**
 * Puts a `mismatch` error on the confirmation field while it is filled in and differs from the new password, and takes
 * it away when it does not. Called from a validator of the group, which is where both fields are known.
 */
export function syncPasswordMismatch(group: AbstractControl, newName = 'newPassword', confirmName = 'confirmPassword'): void {
  const next = group.get(newName);
  const confirm = group.get(confirmName);
  if (!next || !confirm) {
    return;
  }
  if (confirm.value && next.value !== confirm.value) {
    confirm.setErrors({ ...confirm.errors, mismatch: true });
  } else if (confirm.hasError('mismatch')) {
    const { mismatch: _mismatch, ...others } = confirm.errors ?? {};
    confirm.setErrors(Object.keys(others).length ? others : null);
  }
}

/** A validator for a group with a new password and its confirmation. */
export const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
  syncPasswordMismatch(group);
  return null;
};
