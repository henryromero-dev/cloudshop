import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AuthStore } from '../../../application/state/auth.store';
import { InvalidCredentialsError, Session, UserRole } from '../../../core/model/auth.model';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { PasswordToggleComponent } from '../../shared/components/password-toggle/password-toggle.component';
import { resolveReturnUrl } from '../utils/return-url';

@Component({
  selector: 'cs-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    BrandLogoComponent,
    PasswordToggleComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: '../styles/auth-page.scss',
})
export class LoginComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  public readonly form = this.formBuilder.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  public readonly isSubmitting = signal(false);
  private readonly config = safeResource({ stream: () => this.auth.config() });
  /** The way out for a forgotten password is only offered when the store can send the code. */
  public readonly canRecoverPassword = computed(() => this.config.value()?.passwordReset ?? false);
  public readonly errorKey = signal<string | null>(null);
  public readonly returnUrlParams = () => {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    return returnUrl ? { returnUrl } : {};
  };

  private resolveTarget(session: Session): string {
    if (session.user.role === UserRole.Admin) {
      return '/backoffice/dashboard';
    }
    return resolveReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
  }

  public submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorKey.set(null);
    this.auth
      .login(this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (session) => {
          this.isSubmitting.set(false);
          void this.router.navigateByUrl(this.resolveTarget(session));
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorKey.set(
            error instanceof InvalidCredentialsError
              ? 'auth.login.invalid_credentials'
              : 'errors.unexpected',
          );
        },
      });
  }
}
