import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../application/state/auth.store';
import { RegistrationConflictError } from '../../../core/model/auth.model';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { resolveReturnUrl } from '../utils/return-url';

@Component({
  selector: 'cs-register',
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
  });
  public readonly isSubmitting = signal(false);
  public readonly errorKey = signal<string | null>(null);

  public readonly returnUrlParams = () => {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    return returnUrl ? { returnUrl } : {};
  };

  public submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorKey.set(null);
    this.auth
      .register(this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          void this.router.navigateByUrl(resolveReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
        },
        error: (error: unknown) => {
          this.isSubmitting.set(false);
          this.errorKey.set(
            error instanceof RegistrationConflictError
              ? `auth.register.${error.field}_taken`
              : 'errors.unexpected',
          );
        },
      });
  }
}
