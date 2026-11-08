import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../application/state/auth.store';
import { ProfileRepository } from '../../../core/ports/profile.repository';
import { CustomerDetailsFormComponent } from '../../shared/components/customer-details-form/customer-details-form.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { NotificationService } from '../../shared/services/notification.service';
import { createCustomerDetailsForm, toDetailsFormValue } from '../../shared/utils/customer-details.form';
import { safeResource } from '../../../application/safe-resource';

@Component({
  selector: 'cs-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    CustomerDetailsFormComponent,
    LoadingOverlayComponent,
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent {
  private readonly auth = inject(AuthStore);
  private readonly profiles = inject(ProfileRepository);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly user = this.auth.user;
  public readonly details = createCustomerDetailsForm(inject(FormBuilder));
  public readonly isSaving = signal(false);

  public readonly profile = safeResource({
    params: () => this.user() ?? undefined,
    stream: () => this.profiles.get(),
  });

  public readonly isBusy = computed(() => this.profile.isLoading() || this.isSaving());

  constructor() {
    effect(() => {
      const loaded = this.profile.value();
      if (loaded) {
        this.details.reset(toDetailsFormValue(loaded));
      }
    });
  }

  public save(): void {
    const user = this.user();
    if (!user) {
      return;
    }
    if (this.details.invalid) {
      this.details.markAllAsTouched();
      return;
    }
    this.isSaving.set(true);
    this.profiles
      .save(this.details.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.details.reset(toDetailsFormValue(saved));
          this.notifications.success('public.profile.saved');
        },
        error: () => this.isSaving.set(false),
      });
  }
}
