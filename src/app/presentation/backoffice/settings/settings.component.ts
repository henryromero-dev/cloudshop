import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { emailListValidator } from '../../../core/model/email-list';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../shared/utils/form-state';
import { NotificationService } from '../../shared/services/notification.service';

/** Store-wide parameters. For now: the emails that are told about every new purchase. */
@Component({
  selector: 'cs-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, TranslocoPipe, LoadingOverlayComponent, UnsavedChangesDirective],
  templateUrl: './settings.component.html',
})
export class SettingsComponent {
  private readonly repository = inject(SettingsRepository);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly form = this.formBuilder.nonNullable.group({
    orderNotificationEmail: ['', [emailListValidator, Validators.maxLength(1000)]],
  });
  public readonly isSaving = signal(false);

  private readonly formState = trackForm(this.form);
  public readonly hasUnsaved = this.formState.dirty;
  public readonly canSave = computed(() => !this.isSaving() && this.formState.valid() && this.formState.dirty());

  public readonly settings = safeResource({ stream: () => this.repository.get() });
  public readonly isBusy = computed(() => this.settings.isLoading() || this.isSaving());

  constructor() {
    effect(() => {
      const loaded = this.settings.value();
      if (loaded) {
        this.form.reset({ orderNotificationEmail: loaded.orderNotificationEmail ?? '' });
      }
    });
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const email = this.form.controls.orderNotificationEmail.value.trim();
    this.isSaving.set(true);
    this.repository
      .save({ orderNotificationEmail: email || null })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.settings.saved');
          this.settings.reload();
        },
        error: () => this.isSaving.set(false),
      });
  }
}
