import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import {
  PROMO_CODE_PATTERN,
  PromoCodeInput,
  PromoDiscountType,
  generatePromoCode,
  normalizePromoCode,
} from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { trackForm } from '../../../shared/utils/form-state';

function toLocalDateInput(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromLocalDateInput(raw: string, bound: 'start' | 'end'): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date =
    bound === 'start'
      ? new Date(year, month, day, 0, 0, 0, 0)
      : new Date(year, month, day, 23, 59, 59, 999);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function optionalNumber(raw: string | number | null): number | null {
  if (raw === null || raw === '') {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatSummaryDate(raw: string, locale: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!match) {
    return null;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

function formatSummaryMoney(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(value);
}

@Component({
  selector: 'cs-promo-code-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './promo-code-form.component.html',
  styleUrl: './promo-code-form.component.scss',
})
export class PromoCodeFormComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly lang = inject(LanguageService).active;
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  public readonly id = input<string>();
  public readonly discountTypes = Object.values(PromoDiscountType);

  public readonly form = this.formBuilder.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9_-]{3,32}$/)]],
    description: [''],
    promoterId: [null as string | null],
    discountType: [PromoDiscountType.Percentage as PromoDiscountType, Validators.required],
    discountValue: [10, [Validators.required, Validators.min(0.01)]],
    maxDiscount: [null as number | null],
    minOrderAmount: [null as number | null],
    commissionRate: [null as number | null, [Validators.min(0), Validators.max(100)]],
    maxUses: [null as number | null, Validators.min(1)],
    maxUsesPerCustomer: [null as number | null, Validators.min(1)],
    startsAt: [''],
    expiresAt: [''],
    active: [true],
  });

  public readonly isSaving = signal(false);
  private readonly settled = signal(false);

  public readonly promoCode = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.repository.getPromoCode(params) : of(null)),
  });
  public readonly promoters = safeResource({
    stream: () => this.repository.listAllPromoters(),
  });

  public readonly promoterOptions = computed(() => this.promoters.value() ?? []);
  public readonly isEditing = computed(() => !!this.id());
  public readonly isBusy = computed(() => this.promoCode.isLoading() || this.isSaving());

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  private readonly discountTypeValue = toSignal(this.form.controls.discountType.valueChanges, {
    initialValue: PromoDiscountType.Percentage as PromoDiscountType,
  });
  private readonly promoterIdValue = toSignal(this.form.controls.promoterId.valueChanges, {
    initialValue: null as string | null,
  });
  public readonly isPercentage = computed(() => this.discountTypeValue() === PromoDiscountType.Percentage);
  public readonly hasPromoter = computed(() => Boolean(this.promoterIdValue()));

  public readonly summary = computed(() => {
    const locale = this.lang();
    const raw = { ...this.form.getRawValue(), ...this.formValue() };
    const line = (key: string, params: Record<string, unknown> = {}) => ({
      key: `backoffice.promo_code.summary.${key}`,
      params,
    });

    const code = normalizePromoCode(raw.code ?? '');
    const discountValue = Number(raw.discountValue) || 0;
    const isPercent = raw.discountType === PromoDiscountType.Percentage;
    const discountLabel = isPercent ? `${discountValue}%` : formatSummaryMoney(discountValue, locale);
    const maxDiscount = isPercent ? optionalNumber(raw.maxDiscount) : null;

    let lead: { key: string; params: Record<string, unknown> };
    if (code && maxDiscount !== null && maxDiscount > 0) {
      lead = line('lead_code_cap', {
        code,
        discount: discountLabel,
        cap: formatSummaryMoney(maxDiscount, locale),
      });
    } else if (code) {
      lead = line('lead_code', { code, discount: discountLabel });
    } else if (maxDiscount !== null && maxDiscount > 0) {
      lead = line('lead_unnamed_cap', {
        discount: discountLabel,
        cap: formatSummaryMoney(maxDiscount, locale),
      });
    } else {
      lead = line('lead_unnamed', { discount: discountLabel });
    }

    const details: { key: string; params: Record<string, unknown> }[] = [];
    const startLabel = formatSummaryDate(raw.startsAt ?? '', locale);
    const endLabel = formatSummaryDate(raw.expiresAt ?? '', locale);
    if (startLabel && endLabel) {
      details.push(line('dates_between', { start: startLabel, end: endLabel }));
    } else if (startLabel) {
      details.push(line('dates_from', { start: startLabel }));
    } else if (endLabel) {
      details.push(line('dates_until', { end: endLabel }));
    } else {
      details.push(line('dates_always'));
    }

    const minOrder = optionalNumber(raw.minOrderAmount);
    details.push(
      minOrder !== null && minOrder > 0
        ? line('min_order', { amount: formatSummaryMoney(minOrder, locale) })
        : line('no_min_order'),
    );

    const maxUses = optionalNumber(raw.maxUses);
    const maxPerCustomer = optionalNumber(raw.maxUsesPerCustomer);
    if (maxUses !== null && maxPerCustomer !== null) {
      details.push(line('uses_both', { total: maxUses, perCustomer: maxPerCustomer }));
    } else if (maxUses !== null) {
      details.push(line('uses_total', { total: maxUses }));
    } else if (maxPerCustomer !== null) {
      details.push(line('uses_per_customer', { perCustomer: maxPerCustomer }));
    } else {
      details.push(line('uses_unlimited'));
    }

    const promoter = raw.promoterId
      ? this.promoterOptions().find((item) => item.id === raw.promoterId)
      : null;
    if (promoter) {
      const rate = optionalNumber(raw.commissionRate) ?? promoter.defaultCommissionRate;
      details.push(line('promoter', { name: promoter.name, rate }));
    } else {
      details.push(line('store_campaign'));
    }

    details.push(raw.active ? line('status_active') : line('status_inactive'));
    return { lead, details };
  });

  private readonly formState = trackForm(this.form);
  public readonly hasUnsaved = computed(() => !this.settled() && this.formState.dirty());
  public readonly canSave = computed(
    () => !this.isSaving() && this.formState.valid() && (!this.isEditing() || this.formState.dirty()),
  );

  constructor() {
    effect(() => {
      if (this.id() && this.promoCode.status() === 'resolved' && this.promoCode.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/promo-codes']);
      }
    });

    effect(() => {
      const loaded = this.promoCode.value();
      if (loaded) {
        this.form.reset({
          code: loaded.code,
          description: loaded.description,
          promoterId: loaded.promoterId,
          discountType: loaded.discountType,
          discountValue: loaded.discountValue,
          maxDiscount: loaded.maxDiscount,
          minOrderAmount: loaded.minOrderAmount,
          commissionRate: loaded.promoterId ? (loaded.commissionRate ?? loaded.effectiveCommissionRate) : null,
          maxUses: loaded.maxUses,
          maxUsesPerCustomer: loaded.maxUsesPerCustomer,
          startsAt: toLocalDateInput(loaded.startsAt),
          expiresAt: toLocalDateInput(loaded.expiresAt),
          active: loaded.active,
        });
      }
    });
  }

  public onPromoterChange(promoterId: string | null): void {
    const promoter = promoterId ? this.promoterOptions().find((item) => item.id === promoterId) : null;
    this.form.controls.commissionRate.setValue(promoter ? promoter.defaultCommissionRate : null);
  }

  public generateCode(): void {
    const selectedPromoterId = this.form.controls.promoterId.value;
    const promoter = this.promoterOptions().find((item) => item.id === selectedPromoterId);
    this.form.controls.code.setValue(generatePromoCode(promoter?.name));
    this.form.controls.code.markAsDirty();
    this.form.controls.code.markAsTouched();
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const raw = this.form.getRawValue();
    const normalized = normalizePromoCode(raw.code);
    if (!PROMO_CODE_PATTERN.test(normalized)) {
      return;
    }
    const payload: PromoCodeInput = {
      id: this.id(),
      code: normalized,
      description: raw.description,
      promoterId: raw.promoterId,
      discountType: raw.discountType,
      discountValue: Number(raw.discountValue),
      maxDiscount: raw.discountType === PromoDiscountType.Percentage ? optionalNumber(raw.maxDiscount) : null,
      minOrderAmount: optionalNumber(raw.minOrderAmount),
      commissionRate: raw.promoterId ? optionalNumber(raw.commissionRate) : null,
      maxUses: optionalNumber(raw.maxUses),
      maxUsesPerCustomer: optionalNumber(raw.maxUsesPerCustomer),
      startsAt: fromLocalDateInput(raw.startsAt, 'start'),
      expiresAt: fromLocalDateInput(raw.expiresAt, 'end'),
      active: raw.active,
    };

    this.isSaving.set(true);
    this.repository
      .savePromoCode(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.promo_code.saved');
          if (this.id()) {
            this.form.markAsPristine();
            this.promoCode.reload();
          } else {
            this.settled.set(true);
            this.form.markAsPristine();
            this.cdr.detectChanges();
            void this.router.navigate(['/backoffice/promo-code', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }
}
