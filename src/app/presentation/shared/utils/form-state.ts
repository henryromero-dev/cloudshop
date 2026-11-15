import { Signal, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { startWith } from 'rxjs';

export interface FormState {
  /** Something was typed since the form was loaded, saved or reset. */
  dirty: Signal<boolean>;
  valid: Signal<boolean>;
}

/**
 * The dirty and valid state of a form as signals. The form's own flags are plain properties that change without
 * anything to react to, so a screen that decides from them (whether Save is enabled, whether leaving needs asking)
 * would not notice. Call it where the form is created, which needs an injection context.
 */
export function trackForm(form: AbstractControl): FormState {
  const events = toSignal(form.events.pipe(startWith(null)), { initialValue: null });
  return {
    dirty: computed(() => (events(), form.dirty)),
    valid: computed(() => (events(), form.valid)),
  };
}
