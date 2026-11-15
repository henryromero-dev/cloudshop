import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { trackForm } from './form-state';

describe('trackForm', () => {
  const track = () => {
    const form = new FormGroup({ name: new FormControl('', { nonNullable: true, validators: Validators.required }) });
    return { form, state: TestBed.runInInjectionContext(() => trackForm(form)) };
  };

  it('starts as the form is: clean, and as valid as it is', () => {
    const { state } = track();

    expect(state.dirty()).toBe(false);
    expect(state.valid()).toBe(false);
  });

  it('notices what is typed, and that it makes the form valid', () => {
    const { form, state } = track();

    form.controls.name.setValue('Camisetas');
    form.controls.name.markAsDirty();

    expect(state.dirty()).toBe(true);
    expect(state.valid()).toBe(true);
  });

  it('notices the form being cleared again by a save or a reload', () => {
    const { form, state } = track();
    form.controls.name.setValue('Camisetas');
    form.controls.name.markAsDirty();
    expect(state.dirty()).toBe(true);

    form.markAsPristine();
    expect(state.dirty()).toBe(false);

    form.controls.name.markAsDirty();
    form.reset({ name: 'Otra' });
    expect(state.dirty()).toBe(false);
  });

  it('notices a value that stops being valid', () => {
    const { form, state } = track();
    form.controls.name.setValue('x');
    expect(state.valid()).toBe(true);

    form.controls.name.setValue('');
    expect(state.valid()).toBe(false);
  });
});
