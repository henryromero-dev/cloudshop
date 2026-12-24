import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, startWith } from 'rxjs';
import { safeResource } from '../../../application/safe-resource';
import { ShippingRate } from '../../../core/model/settings.model';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../shared/utils/form-state';
import { NotificationService } from '../../shared/services/notification.service';

const MAX_RATES = 50;
const MONEY = [Validators.required, Validators.min(0), Validators.pattern(/^\d+(\.\d{1,2})?$/)];
const WEIGHT = [Validators.required, Validators.min(0.001), Validators.pattern(/^\d+(\.\d{1,3})?$/)];

const uniqueWeights = (rates: AbstractControl): ValidationErrors | null => {
  const weights = (rates as FormArray).getRawValue().flatMap((rate: { upToKg: number | null }) => rate.upToKg ?? []);
  return new Set(weights).size === weights.length ? null : { repeatedWeight: true };
};

/** How shipping is charged: a table of rates by weight, and the purchase amount from which it is free. */
@Component({
  selector: 'cs-shipping-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
    ReactiveFormsModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './shipping-settings.component.html',
  styleUrl: './shipping-settings.component.scss',
})
export class ShippingSettingsComponent {
  private readonly repository = inject(SettingsRepository);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly form = this.formBuilder.group({
    rates: this.formBuilder.array<ReturnType<ShippingSettingsComponent['rateGroup']>>([], uniqueWeights),
    overCost: this.formBuilder.control<number | null>(0, MONEY),
    freeFromEnabled: this.formBuilder.nonNullable.control(false),
    freeFrom: this.formBuilder.control<number | null>({ value: 0, disabled: true }, MONEY),
  });
  public readonly isSaving = signal(false);

  private readonly formState = trackForm(this.form);
  public readonly hasUnsaved = this.formState.dirty;
  public readonly canSave = computed(() => !this.isSaving() && this.formState.valid() && this.formState.dirty());

  private readonly value = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { requireSync: true },
  );
  private readonly filledRates = computed(() =>
    this.value()
      .rates.filter((rate): rate is ShippingRate => rate.upToKg !== null && rate.cost !== null)
      .sort((a, b) => a.upToKg - b.upToKg),
  );
  public readonly canAddRate = computed(() => this.value().rates.length < MAX_RATES);
  public readonly heaviest = computed(() => this.filledRates().at(-1)?.upToKg ?? null);
  /** A heavier parcel that pays less than a lighter one is allowed, but it is usually a typo. */
  public readonly hasCheaperHeavier = computed(() => {
    const over = this.value().overCost;
    const costs = [...this.filledRates().map((rate) => rate.cost), ...(over === null ? [] : [over])];
    return costs.some((cost, index) => index > 0 && cost < costs[index - 1]);
  });

  public readonly policy = safeResource({ stream: () => this.repository.getShipping() });
  public readonly isBusy = computed(() => this.policy.isLoading() || this.isSaving());

  constructor() {
    const { freeFromEnabled, freeFrom } = this.form.controls;
    freeFromEnabled.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((enabled) => (enabled ? freeFrom.enable() : freeFrom.disable()));

    effect(() => {
      const loaded = this.policy.value();
      if (loaded) {
        const { rates } = this.form.controls;
        rates.clear();
        loaded.rates.forEach((rate) => rates.push(this.rateGroup(rate)));
        this.form.reset(loaded);
      }
    });
  }

  public addRate(): void {
    this.form.controls.rates.push(this.rateGroup());
    this.form.markAsDirty();
  }

  public removeRate(index: number): void {
    this.form.controls.rates.removeAt(index);
    this.form.markAsDirty();
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const { overCost, freeFromEnabled, freeFrom } = this.form.getRawValue();
    this.isSaving.set(true);
    this.repository
      .saveShipping({ rates: this.filledRates(), overCost: overCost ?? 0, freeFromEnabled, freeFrom: freeFrom ?? 0 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.settings.saved');
          this.policy.reload();
        },
        error: () => this.isSaving.set(false),
      });
  }

  private rateGroup(rate?: ShippingRate) {
    return this.formBuilder.group({
      upToKg: this.formBuilder.control<number | null>(rate?.upToKg ?? null, WEIGHT),
      cost: this.formBuilder.control<number | null>(rate?.cost ?? null, MONEY),
    });
  }
}
