import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AuthStore } from '../../../application/state/auth.store';
import { RegistrationConflictError } from '../../../core/model/auth.model';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { TurnstileComponent } from '../../shared/components/turnstile/turnstile.component';
import { resolveReturnUrl } from '../utils/return-url';

@Component({
  selector: 'cs-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    BrandLogoComponent,
    TurnstileComponent,
  ],
  templateUrl: './register.component.html',
  styleUrl: '../styles/auth-page.scss',
})
export class RegisterComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  public readonly form = this.formBuilder.nonNullable.group({
    username: [
      '',
      [Validators.required, Validators.minLength(3), Validators.maxLength(32), Validators.pattern(/^[A-Za-z0-9._-]+$/)],
    ],
    displayName: ['', Validators.maxLength(80)],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    acceptTerms: [false, Validators.requiredTrue],
  });
  public readonly isSubmitting = signal(false);
  public readonly errorKey = signal<string | null>(null);

  private readonly turnstile = viewChild(TurnstileComponent);
  private readonly captchaToken = signal<string | null>(null);

  private readonly config = safeResource({ stream: () => this.auth.config() });
  public readonly siteKey = computed(() => this.config.value()?.captchaSiteKey ?? null);

  public readonly canSubmit = computed(
    () => !this.isSubmitting() && !this.config.isLoading() && (this.siteKey() === null || this.captchaToken() !== null),
  );

  public onCaptchaToken(token: string | null): void {
    this.captchaToken.set(token);
    if (token) {
      this.errorKey.set(null);
    }
  }

  public onCaptchaLoadFailed(): void {
    this.errorKey.set('auth.register.captcha_load_error');
  }

  public readonly returnUrlParams = () => {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    return returnUrl ? { returnUrl } : {};
  };

  public submit(): void {
    if (this.form.invalid || !this.canSubmit()) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorKey.set(null);
    // Accepting the terms is checked here, before the account is created; it is not part of the account.
    const { acceptTerms: _accepted, ...account } = this.form.getRawValue();
    this.auth
      .register({ ...account, captchaToken: this.captchaToken() ?? undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigateByUrl(resolveReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          // A token is good for one check only: a new one is needed whatever the reason for the failure.
          this.turnstile()?.reset();
          this.errorKey.set(
            error instanceof RegistrationConflictError
              ? `auth.register.${error.field}_taken`
              : 'errors.unexpected',
          );
        },
      });
  }
}
