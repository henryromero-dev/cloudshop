import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild, viewChildren } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroupDirective, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../../application/state/auth.store';
import { problemOf } from '../../../../infrastructure/http/http-error';
import { PasswordToggleComponent } from '../../../shared/components/password-toggle/password-toggle.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../../shared/utils/form-state';
import { PASSWORD_MAX, PASSWORD_MIN, syncPasswordMismatch, tooManyBytes } from '../../../shared/utils/password-rules';

/** The new password has to be typed twice, and has to be a different one. */
const newPasswordRules = (group: AbstractControl): ValidationErrors | null => {
  const current = group.get('currentPassword');
  const next = group.get('newPassword');
  syncPasswordMismatch(group);
  return current && next && next.value && current.value === next.value ? { unchanged: true } : null;
};

/**
 * Changing the password of the account, from the profile. The current one is asked for, so a session left open on
 * someone else's screen is not enough to take the account over; the new one is typed twice and has to differ.
 */
@Component({
  selector: 'cs-password-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslocoPipe, UnsavedChangesDirective, PasswordToggleComponent],
  templateUrl: './password-form.component.html',
  styleUrl: './password-form.component.scss',
})
export class PasswordFormComponent {
  private readonly auth = inject(AuthStore);
  private readonly directive = viewChild.required(FormGroupDirective);
  private readonly destroyRef = inject(DestroyRef);

  public readonly min = PASSWORD_MIN;
  public readonly max = PASSWORD_MAX;

  public readonly form = inject(FormBuilder).nonNullable.group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(PASSWORD_MAX)]],
      newPassword: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX), tooManyBytes]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: newPasswordRules },
  );
  public readonly isSaving = signal(false);
  /** The password was just changed: said at the top of the section until the customer goes on to do something else. */
  public readonly changed = signal(false);
  private readonly eyes = viewChildren(PasswordToggleComponent);

  private readonly formState = trackForm(this.form);

  constructor() {
    // Typing again means that was a different matter: the notice has done its job.
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.changed.set(false));
  }
  /** Something typed and not sent yet: leaving the screen asks first. */
  public readonly hasUnsaved = this.formState.dirty;
  public readonly canSave = computed(() => !this.isSaving() && this.formState.dirty() && this.formState.valid());

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.isSaving.set(true);
    this.auth
      .changePassword({ currentPassword, newPassword })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          // Through the directive, which also forgets that the form was submitted: otherwise the empty fields would
          // be drawn in red, as if the change had failed.
          this.directive().resetForm();
          // What the next one to be typed here shows is up to the customer again: back to dots.
          this.eyes().forEach((eye) => eye.hide());
          this.changed.set(true);
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.showWhy(error);
        },
      });
  }

  /** The reason the server gave goes under the field it is about; the global message says it too. */
  private showWhy(error: unknown): void {
    const code = error instanceof HttpErrorResponse ? problemOf(error)?.code : undefined;
    if (code === 'current_password_incorrect') {
      const current = this.form.controls.currentPassword;
      current.setErrors({ incorrect: true });
      current.markAsTouched();
    }
  }
}
