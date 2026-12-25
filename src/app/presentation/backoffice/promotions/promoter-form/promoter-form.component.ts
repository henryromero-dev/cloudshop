import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { PayoutMethod, PromoterInput } from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { trackForm } from '../../../shared/utils/form-state';
import { PromoterSettlementComponent } from '../promoter-settlement/promoter-settlement.component';

@Component({
  selector: 'cs-promoter-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslocoPipe,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    LoadingOverlayComponent,
    PaginationComponent,
    UnsavedChangesDirective,
    PromoterSettlementComponent,
  ],
  templateUrl: './promoter-form.component.html',
  styleUrl: './promoter-form.component.scss',
})
export class PromoterFormComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  public readonly lang = inject(LanguageService).active;
  public readonly id = input<string>();
  public readonly payoutMethods = Object.values(PayoutMethod);

  public readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    userLogin: [''],
    defaultCommissionRate: [10, [Validators.required, Validators.min(0), Validators.max(100)]],
    payoutMethod: [null as PayoutMethod | null],
    payoutDetails: [''],
    notes: [''],
    active: [true],
  });

  public readonly isSaving = signal(false);
  public readonly payoutsPage = signal(1);
  public readonly payoutsPageSize = signal(10);
  private readonly settled = signal(false);

  public readonly promoter = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.repository.getPromoter(params) : of(null)),
  });

  public readonly payouts = safeResource({
    params: () => {
      const promoterId = this.id();
      return promoterId
        ? { page: this.payoutsPage(), pageSize: this.payoutsPageSize(), promoterId }
        : undefined;
    },
    stream: ({ params }) => this.repository.listPayouts(params),
  });

  public readonly isEditing = computed(() => !!this.id());
  public readonly current = computed(() => this.promoter.value() ?? null);
  public readonly payoutRows = computed(() => this.payouts.value()?.items ?? []);
  public readonly payoutsTotal = computed(() => this.payouts.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.promoter.isLoading() || this.isSaving());

  private readonly formState = trackForm(this.form);
  public readonly hasUnsaved = computed(() => !this.settled() && this.formState.dirty());
  public readonly canSave = computed(
    () => !this.isSaving() && this.formState.valid() && (!this.isEditing() || this.formState.dirty()),
  );

  constructor() {
    effect(() => {
      if (this.id() && this.promoter.status() === 'resolved' && this.promoter.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/promoters']);
      }
    });

    effect(() => {
      const loaded = this.promoter.value();
      if (loaded) {
        this.form.reset({
          name: loaded.name,
          email: loaded.email,
          userLogin: loaded.linkedUsername ?? '',
          defaultCommissionRate: loaded.defaultCommissionRate,
          payoutMethod: loaded.payoutMethod,
          payoutDetails: loaded.payoutDetails,
          notes: loaded.notes,
          active: loaded.active,
        });
      }
    });
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const raw = this.form.getRawValue();
    const payload: PromoterInput = {
      id: this.id(),
      name: raw.name,
      email: raw.email,
      userLogin: raw.userLogin.trim() || null,
      defaultCommissionRate: Number(raw.defaultCommissionRate),
      payoutMethod: raw.payoutMethod,
      payoutDetails: raw.payoutDetails,
      notes: raw.notes,
      active: raw.active,
    };
    this.isSaving.set(true);
    this.repository
      .savePromoter(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.promoter.saved');
          if (this.id()) {
            this.form.markAsPristine();
            this.promoter.reload();
          } else {
            this.settled.set(true);
            this.form.markAsPristine();
            this.cdr.detectChanges();
            void this.router.navigate(['/backoffice/promoter', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }

  public changePayoutsPageSize(size: number): void {
    this.payoutsPageSize.set(size);
    this.payoutsPage.set(1);
  }

  public onPayoutSettled(): void {
    this.promoter.reload();
    this.payoutsPage.set(1);
    this.payouts.reload();
  }
}
