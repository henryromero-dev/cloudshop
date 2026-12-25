import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { PayoutMethod, PromoterSummary } from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { trackForm } from '../../../shared/utils/form-state';

@Component({
  selector: 'cs-promoter-settlement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
    LocalizedCurrencyPipe,
  ],
  templateUrl: './promoter-settlement.component.html',
  styleUrl: './promoter-settlement.component.scss',
})
export class PromoterSettlementComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly promoter = input.required<PromoterSummary>();
  public readonly settled = output<void>();

  public readonly payoutMethods = Object.values(PayoutMethod);
  public readonly isSettling = signal(false);

  public readonly payoutForm = this.formBuilder.nonNullable.group({
    method: [PayoutMethod.PagoMovil as PayoutMethod, Validators.required],
    reference: [''],
    notes: [''],
  });

  private readonly payoutFormState = trackForm(this.payoutForm);
  public readonly canSettle = computed(
    () => this.promoter().stats.approvedAmount > 0 && !this.isSettling() && this.payoutFormState.valid(),
  );

  constructor() {
    effect(() => {
      const preferred = this.promoter().payoutMethod;
      if (preferred) {
        this.payoutForm.patchValue({ method: preferred });
      }
    });
  }

  public submitPayout(): void {
    if (!this.canSettle()) {
      return;
    }
    const raw = this.payoutForm.getRawValue();
    this.isSettling.set(true);
    this.repository
      .createPayout({
        promoterId: this.promoter().id,
        method: raw.method,
        reference: raw.reference,
        notes: raw.notes,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSettling.set(false);
          this.payoutForm.patchValue({ reference: '', notes: '' });
          this.notifications.success('backoffice.promoter.payout_registered');
          this.settled.emit();
        },
        error: () => this.isSettling.set(false),
      });
  }
}
