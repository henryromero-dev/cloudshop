import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { CustomerInput } from '../../../../core/model/sales.model';
import { VENEZUELA_DOCUMENT } from '../../../../core/model/venezuela.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../../shared/utils/form-state';
import { NotificationService } from '../../../shared/services/notification.service';
import { safeResource } from '../../../../application/safe-resource';

@Component({
  selector: 'cs-customer-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, RouterLink, TranslocoPipe, LoadingOverlayComponent, UnsavedChangesDirective],
  templateUrl: './customer-form.component.html',
})
export class CustomerFormComponent {
  private readonly repository = inject(CustomerRepository);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly id = input<string>();

  public readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    documentId: ['', [Validators.required, Validators.pattern(VENEZUELA_DOCUMENT), Validators.maxLength(20)]],
    address: [''],
  });

  public readonly isSaving = signal(false);

  public readonly customer = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.repository.getById(params) : of(null)),
  });

  public readonly isEditing = computed(() => !!this.id());
  public readonly isBusy = computed(() => this.customer.isLoading() || this.isSaving());

  private readonly formState = trackForm(this.form);
  /** Set once the record is saved and the screen is about to move to it, so that is not taken for losing edits. */
  private readonly settled = signal(false);
  public readonly hasUnsaved = computed(() => !this.settled() && this.formState.dirty());
  public readonly canSave = computed(() => !this.isSaving() && this.formState.valid() && (!this.isEditing() || this.formState.dirty()));

  constructor() {
    // An id that does not exist (deleted by someone else, or a stale link): say so and go back to the list.
    effect(() => {
      if (this.id() && this.customer.status() === 'resolved' && this.customer.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/customers']);
      }
    });

    effect(() => {
      const loaded = this.customer.value();
      if (loaded) {
        this.form.reset({
          firstName: loaded.firstName,
          lastName: loaded.lastName,
          email: loaded.email,
          phone: loaded.phone,
          documentId: loaded.documentId,
          address: loaded.address,
        });
      }
    });
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const input: CustomerInput = { id: this.id(), ...this.form.getRawValue() };
    this.isSaving.set(true);
    this.repository
      .save(input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.customer.saved');
          if (this.id()) {
            this.customer.reload();
          } else {
            this.settled.set(true);
            void this.router.navigate(['/backoffice/customer', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }
}
