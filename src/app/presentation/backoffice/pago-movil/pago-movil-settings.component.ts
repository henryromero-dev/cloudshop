import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { VENEZUELA_BANKS, VENEZUELA_DOCUMENT, VENEZUELA_MOBILE_PHONE } from '../../../core/model/venezuela.model';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../shared/utils/form-state';
import { NotificationService } from '../../shared/services/notification.service';

/** The account customers send Pago Móvil payments to. The method shows up at checkout once the three fields are set. */
@Component({
  selector: 'cs-pago-movil-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './pago-movil-settings.component.html',
  styleUrl: './pago-movil-settings.component.scss',
})
export class PagoMovilSettingsComponent {
  private readonly repository = inject(SettingsRepository);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly banks = VENEZUELA_BANKS;

  public readonly form = this.formBuilder.nonNullable.group({
    bankCode: [''],
    phone: ['', [Validators.pattern(VENEZUELA_MOBILE_PHONE)]],
    document: ['', [Validators.pattern(VENEZUELA_DOCUMENT)]],
  });
  public readonly isSaving = signal(false);

  private readonly formState = trackForm(this.form);
  public readonly hasUnsaved = this.formState.dirty;
  public readonly canSave = computed(() => !this.isSaving() && this.formState.valid() && this.formState.dirty());

  public readonly account = safeResource({ stream: () => this.repository.getPagoMovil() });
  public readonly isBusy = computed(() => this.account.isLoading() || this.isSaving());
  public readonly isActive = computed(() => {
    const account = this.account.value();
    return Boolean(account?.bankCode && account.phone && account.document);
  });

  constructor() {
    effect(() => {
      const account = this.account.value();
      if (account) {
        this.form.reset({
          bankCode: account.bankCode ?? '',
          phone: account.phone ?? '',
          document: account.document ?? '',
        });
      }
    });
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const { bankCode, phone, document } = this.form.getRawValue();
    this.isSaving.set(true);
    this.repository
      .savePagoMovil({
        bankCode: bankCode || null,
        phone: phone.trim() || null,
        document: document.trim() || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.settings.saved');
          this.account.reload();
        },
        error: () => this.isSaving.set(false),
      });
  }
}
