import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AuthStore } from '../../../application/state/auth.store';
import { problemOf } from '../../../infrastructure/http/http-error';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { PasswordToggleComponent } from '../../shared/components/password-toggle/password-toggle.component';
import { PASSWORD_MAX, PASSWORD_MIN, passwordsMatch, tooManyBytes } from '../../shared/utils/password-rules';

export const CODE_LENGTH = 6;
/** The API does not send another code to the same account sooner than this. */
export const RESEND_SECONDS = 60;

type Step = 'request' | 'reset' | 'done';

/**
 * Recovering a forgotten password: the visitor asks for a code, gets it by email, and enters it with a new password.
 * Asking for the code answers the same whether the account exists or not, so this page never says which it is.
 */
@Component({
  selector: 'cs-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslocoPipe, BrandLogoComponent, PasswordToggleComponent],
  templateUrl: './forgot-password.component.html',
  styleUrl: '../styles/auth-page.scss',
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);

  public readonly min = PASSWORD_MIN;
  public readonly max = PASSWORD_MAX;
  public readonly codeLength = CODE_LENGTH;

  private readonly config = safeResource({ stream: () => this.auth.config() });
  /** Without an email provider no code can be sent, so the page says so instead of promising one. */
  public readonly available = computed(() => this.config.value()?.passwordReset ?? false);
  public readonly checking = computed(() => this.config.isLoading());

  public readonly step = signal<Step>('request');
  /** What was asked about (username or email), to say where the code went and to send it back with the code. */
  public readonly login = signal('');

  public readonly requestForm = inject(FormBuilder).nonNullable.group({ login: ['', [Validators.required, Validators.maxLength(254)]] });
  public readonly resetForm = inject(FormBuilder).nonNullable.group(
    {
      code: ['', [Validators.required, Validators.pattern(new RegExp(`^\\d{${CODE_LENGTH}}$`))]],
      newPassword: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX), tooManyBytes]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  public readonly isSubmitting = signal(false);
  /** The server did not accept the code: wrong, expired or used up (it never says which). */
  public readonly codeRejected = signal(false);
  /** Another code was just sent. */
  public readonly resent = signal(false);
  /** Seconds before another code can be asked for. */
  public readonly cooldown = signal(0);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
  }

  /** Asks for the code to be sent, and goes on to where it is entered. */
  public sendCode(): void {
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }
    if (this.isSubmitting()) {
      return;
    }
    const login = this.requestForm.getRawValue().login.trim();
    this.ask(login, () => {
      this.login.set(login);
      this.resetForm.reset();
      this.codeRejected.set(false);
      this.resent.set(false);
      this.step.set('reset');
    });
  }

  public resend(): void {
    if (this.cooldown() > 0 || this.isSubmitting()) {
      return;
    }
    this.ask(this.login(), () => {
      this.codeRejected.set(false);
      this.resent.set(true);
    });
  }

  /** Back to the first step, to ask about another account. */
  public useAnotherAccount(): void {
    clearInterval(this.timer);
    this.cooldown.set(0);
    this.step.set('request');
  }

  public onCode(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (digits !== input.value) {
      input.value = digits;
    }
    this.resetForm.controls.code.setValue(digits);
    this.codeRejected.set(false);
  }

  public submitReset(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    if (this.isSubmitting()) {
      return;
    }
    const { code, newPassword } = this.resetForm.getRawValue();
    this.isSubmitting.set(true);
    this.auth
      .resetPassword({ login: this.login(), code, newPassword })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          clearInterval(this.timer);
          this.step.set('done');
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          if (error instanceof HttpErrorResponse && problemOf(error)?.code === 'invalid_reset_code') {
            this.codeRejected.set(true);
          }
        },
      });
  }

  private ask(login: string, done: () => void): void {
    this.isSubmitting.set(true);
    this.auth
      .requestPasswordReset(login)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.startCooldown();
          done();
        },
        error: () => this.isSubmitting.set(false),
      });
  }

  private startCooldown(): void {
    clearInterval(this.timer);
    this.cooldown.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      this.cooldown.update((seconds) => Math.max(0, seconds - 1));
      if (this.cooldown() === 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }
}
