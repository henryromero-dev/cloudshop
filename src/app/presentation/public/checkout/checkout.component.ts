import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable, firstValueFrom, map, merge } from 'rxjs';
import { AuthStore } from '../../../application/state/auth.store';
import { CartStore } from '../../../application/state/cart.store';
import { ReferralStore } from '../../../application/state/referral.store';
import { CartItem } from '../../../core/model/checkout';
import { normalizePromoCode } from '../../../core/model/promotion.model';
import { EMPTY_PROFILE } from '../../../core/model/profile.model';
import { ContactChannel, Order, PaymentMethod } from '../../../core/model/sales.model';
import { VENEZUELA_BANKS, VENEZUELA_MOBILE_PHONE } from '../../../core/model/venezuela.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { PaymentGateway } from '../../../core/ports/payment.gateway';
import { ProfileRepository } from '../../../core/ports/profile.repository';
import { problemOf } from '../../../infrastructure/http/http-error';
import { CustomerDetailsFormComponent } from '../../shared/components/customer-details-form/customer-details-form.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import {
  CheckoutProgressComponent,
  CheckoutProgressItem,
  CheckoutStepId,
} from './checkout-progress/checkout-progress.component';
import { CheckoutStepComponent, CheckoutStepState } from './checkout-step/checkout-step.component';
import { CheckoutSummaryComponent } from './checkout-summary/checkout-summary.component';
import { LocalizedBolivaresPipe } from '../../shared/pipes/localized-bolivares.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';
import { createCustomerDetailsForm, toDetailsFormValue } from '../../shared/utils/customer-details.form';
import { trackForm } from '../../shared/utils/form-state';
import { safeResource } from '../../../application/safe-resource';

type PaypalState = 'loading' | 'ready' | 'unavailable' | 'error';

@Component({
  selector: 'cs-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatRadioModule,
    MatSelectModule,
    TranslocoPipe,
    LocalizedBolivaresPipe,
    LoadingOverlayComponent,
    CustomerDetailsFormComponent,
    CheckoutProgressComponent,
    CheckoutStepComponent,
    CheckoutSummaryComponent,
  ],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutComponent {
  private readonly cart = inject(CartStore);
  private readonly gateway = inject(PaymentGateway);
  private readonly checkout = inject(CheckoutRepository);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly profiles = inject(ProfileRepository);
  private readonly referral = inject(ReferralStore);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly methods = PaymentMethod;
  public readonly channels = Object.values(ContactChannel);

  public readonly details = createCustomerDetailsForm(this.formBuilder);
  public readonly contactChannel = new FormControl<ContactChannel>(ContactChannel.Email, {
    nonNullable: true,
  });
  public readonly promoInput = new FormControl('', { nonNullable: true });
  private readonly promoDraft = toSignal(this.promoInput.valueChanges, { initialValue: '' });
  public readonly appliedPromoCode = signal<string | null>(null);
  public readonly promoApplying = signal(false);
  public readonly promoErrorKey = signal<string | null>(null);
  public readonly autoAppliedFromLink = signal(false);
  public readonly canApplyPromo = computed(
    () => !this.promoApplying() && this.promoDraft().trim().length > 0,
  );
  private readonly promoDismissed = signal(false);

  private readonly document = inject(DOCUMENT);

  public readonly method = signal<PaymentMethod>(PaymentMethod.PayPal);
  public readonly activeStep = signal<CheckoutStepId>(1);
  public readonly isProcessing = signal(false);
  /** The customer has to accept the terms before any payment starts, whichever way they pay. */
  public readonly termsAccepted = signal(false);
  public readonly termsMissing = signal(false);
  public readonly paypalState = signal<PaypalState>('loading');
  public readonly paypalHost = viewChild<ElementRef<HTMLElement>>('paypalHost');

  public readonly user = this.auth.user;
  public readonly isUsingProfile = signal(false);
  public readonly profile = safeResource({
    params: () => this.user() ?? undefined,
    stream: () => this.profiles.get(),
  });

  public readonly config = safeResource({ stream: () => this.checkout.getConfig() });

  private readonly lines = this.cart.lines;
  public readonly isEmpty = computed(() => this.lines().length === 0);
  private readonly items = computed<CartItem[]>(() =>
    this.lines().map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
  );

  /**
   * The cart priced by the server. Totals shown here are exactly what PayPal will charge.
   */
  public readonly quote = rxResource({
    params: () =>
      this.isEmpty()
        ? undefined
        : { items: this.items(), promoCode: this.appliedPromoCode() ?? undefined },
    stream: ({ params }) => this.checkout.quote(params.items, params.promoCode),
  });

  /** Lines come from the server's quote when there is one, so each line agrees with the total PayPal will charge. */
  public readonly rows = computed(() => {
    const lines = this.summary()?.lines ?? this.lines();
    return lines.map((line) => ({ line, total: line.unitPrice * line.quantity }));
  });
  public readonly summary = computed(() => (this.quote.hasValue() ? (this.quote.value() ?? null) : null));
  public readonly quoteErrorKey = computed(() => {
    const error = this.quote.error();
    if (!(error instanceof HttpErrorResponse)) {
      return null;
    }
    const code = problemOf(error)?.code;
    return code ? `errors.code.${code}` : 'errors.unexpected';
  });
  public readonly canPay = computed(() => this.summary() !== null && !this.isProcessing());
  private readonly detailsState = trackForm(this.details);
  private readonly detailsSnapshot = toSignal(
    merge(this.details.valueChanges, this.details.statusChanges).pipe(
      map(() => ({
        value: this.details.getRawValue(),
        contactValid:
          this.details.controls.email.valid &&
          this.details.controls.firstName.valid &&
          this.details.controls.lastName.valid &&
          this.details.controls.phone.valid &&
          this.details.controls.documentId.valid,
        shippingValid:
          this.details.controls.state.valid &&
          this.details.controls.address.valid &&
          this.details.controls.city.valid &&
          this.details.controls.zip.valid,
      })),
    ),
    {
      initialValue: {
        value: this.details.getRawValue(),
        contactValid: false,
        shippingValid: false,
      },
    },
  );
  public readonly contactValid = computed(() => this.detailsSnapshot().contactValid);
  public readonly shippingValid = computed(() => this.detailsSnapshot().shippingValid);
  public readonly contactSummary = computed(() => {
    const v = this.detailsSnapshot().value;
    return [`${v.firstName} ${v.lastName}`.trim(), v.documentId, v.email, v.phone].filter(Boolean).join(' · ');
  });
  public readonly shippingSummary = computed(() => {
    const v = this.detailsSnapshot().value;
    return [v.state, v.address].filter(Boolean).join(' · ');
  });
  public readonly contactStepState = computed<CheckoutStepState>(() =>
    this.activeStep() === 1 ? 'active' : this.contactValid() ? 'done' : 'upcoming',
  );
  public readonly shippingStepState = computed<CheckoutStepState>(() =>
    this.activeStep() === 2 ? 'active' : this.shippingValid() ? 'done' : 'upcoming',
  );
  public readonly paymentStepState = computed<CheckoutStepState>(() =>
    this.activeStep() === 3 ? 'active' : 'upcoming',
  );
  public readonly progressSteps = computed<readonly CheckoutProgressItem[]>(() => {
    const active = this.activeStep();
    const contactOk = this.contactValid();
    const shippingOk = this.shippingValid();
    return [
      { step: 1, labelKey: 'public.checkout.steps.contact_short', done: contactOk, active: active === 1, reachable: true },
      { step: 2, labelKey: 'public.checkout.steps.shipping_short', done: shippingOk, active: active === 2, reachable: contactOk },
      { step: 3, labelKey: 'public.checkout.steps.payment_short', done: false, active: active === 3, reachable: contactOk && shippingOk },
    ];
  });
  /** What still stands between the customer and paying, in the order they will want to do it. Empty when nothing does. */
  public readonly blockers = computed(() => {
    const missing: string[] = [];
    if (!this.detailsState.valid()) {
      missing.push('public.checkout.missing_details');
    }
    if (this.method() === PaymentMethod.PagoMovil && !this.pagoMovilState.valid()) {
      missing.push('public.checkout.missing_payment');
    }
    if (!this.termsAccepted()) {
      missing.push('public.checkout.missing_terms');
    }
    return missing;
  });
  /** The buttons that pay stay off until there is nothing left to fill in, instead of failing when pressed. */
  public readonly canSubmit = computed(() => this.canPay() && this.blockers().length === 0);
  public readonly isZeroTotal = computed(() => {
    const s = this.summary();
    return s !== null && s.total <= 0;
  });
  public readonly isFreeShipping = computed(() => (this.summary()?.shippingCost ?? 0) === 0);
  public readonly freeShippingThreshold = computed(() => this.config.value()?.freeShippingThreshold ?? 0);
  public readonly freeShippingRemaining = computed(() => {
    const threshold = this.freeShippingThreshold();
    const quoted = this.summary();
    const netItems = (quoted?.itemTotal ?? 0) - (quoted?.promoDiscount ?? 0);
    return Math.max(0, threshold - netItems);
  });

  constructor() {
    // The bag may be days old: reprice it and drop what can no longer be bought before asking for a quote.
    this.cart.refresh();

    // Without a configured PayPal, or when a 100% promo reduces total to zero, fall back to contact-to-pay.
    effect(() => {
      if (this.paypalState() === 'unavailable' || this.isZeroTotal()) {
        this.method.set(PaymentMethod.Contact);
      }
    });

    // If a cart change invalidates an already-applied promo (e.g. drops below minimum), drop the promo so checkout recovers.
    effect(() => {
      const error = this.quote.error();
      const activeCode = untracked(() => this.appliedPromoCode());
      if (activeCode && error instanceof HttpErrorResponse) {
        const code = problemOf(error)?.code;
        if (code?.startsWith('promo_')) {
          untracked(() => {
            this.appliedPromoCode.set(null);
            this.autoAppliedFromLink.set(false);
            this.promoErrorKey.set(`errors.code.${code}`);
          });
        }
      }
    });

    // Auto-apply a referral code captured from `?ref=CODE` once the bag is non-empty.
    effect(() => {
      const refCode = this.referral.code();
      const empty = this.isEmpty();
      if (!refCode || empty || untracked(() => this.appliedPromoCode() || this.promoDismissed() || this.promoApplying())) {
        return;
      }
      untracked(() => this.validateAndApplyPromo(refCode, true));
    });

    effect(() => {
      const profile = this.profile.value();
      if (profile && this.details.pristine) {
        this.details.reset(toDetailsFormValue(profile));
        this.isUsingProfile.set(Boolean(profile.firstName || profile.address));
      } else if (!this.user() && this.isUsingProfile()) {
        this.details.reset(EMPTY_PROFILE);
        this.isUsingProfile.set(false);
        this.activeStep.set(1);
      }
    });

    effect((onCleanup) => {
      const host = this.paypalHost()?.nativeElement;
      const config = this.config.value();
      if (this.activeStep() !== 3 || !host || !config || this.isEmpty()) {
        return;
      }
      if (!config.paypalClientId) {
        this.paypalState.set('unavailable');
        return;
      }

      let cancelled = false;
      let destroy: (() => void) | null = null;
      this.paypalState.set('loading');

      this.gateway
        .mountButtons(
          host,
          { clientId: config.paypalClientId, currency: config.currency },
          {
            validate: () => this.validate(),
            createPayment: async () => {
              const payment = await firstValueFrom(
                this.checkout.createPaypalPayment({
                  items: this.items(),
                  shipping: this.details.getRawValue(),
                  ...(this.appliedPromoCode() ? { promoCode: this.appliedPromoCode()! } : {}),
                }),
              );
              return payment.providerOrderId;
            },
            onApproved: (providerOrderId) =>
              this.finish(this.checkout.capturePaypalPayment(providerOrderId)),
            onCancelled: () => this.notifications.error('public.checkout.cancelled'),
            onError: (error) => {
              if (!(error instanceof HttpErrorResponse)) {
                this.notifications.error('public.checkout.paypal_error');
              }
            },
          },
        )
        .then((handle) => {
          if (cancelled) {
            handle.destroy();
            return;
          }
          destroy = handle.destroy;
          this.paypalState.set('ready');
        })
        .catch(() => {
          if (!cancelled) {
            this.paypalState.set('error');
          }
        });

      onCleanup(() => {
        cancelled = true;
        destroy?.();
      });
    });
  }

  public readonly binanceEnabled = computed(() => this.config.value()?.binanceEnabled ?? false);

  public readonly banks = VENEZUELA_BANKS;
  public readonly pagoMovil = computed(() => this.config.value()?.pagoMovil ?? null);
  public readonly pagoMovilForm = this.formBuilder.nonNullable.group({
    reference: ['', [Validators.required, Validators.pattern(/^\d{4,20}$/)]],
    bankCode: ['', [Validators.required]],
    phone: ['', [Validators.required, Validators.pattern(VENEZUELA_MOBILE_PHONE)]],
  });

  private readonly pagoMovilState = trackForm(this.pagoMovilForm);

  /** What the customer has to send, at the rate the store shows. The order itself fixes the amount on the server. */
  public readonly pagoMovilAmount = computed(() => {
    const pagoMovil = this.pagoMovil();
    const total = this.summary()?.total;
    return pagoMovil && total !== undefined ? Math.round(Math.round(total * 100) * pagoMovil.rate) / 100 : null;
  });

  /** Banks in Venezuela take the amount with a decimal comma, whatever language the page is in. */
  public copyAmount(amount: number): void {
    this.copy(
      new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format(amount),
    );
  }

  public copy(value: string): void {
    void this.document.defaultView?.navigator.clipboard
      ?.writeText(value)
      .then(() => this.notifications.success('public.checkout.pago_movil_copied'))
      .catch(() => undefined);
  }

  public submitPagoMovilOrder(): void {
    if (this.isProcessing() || !this.validate()) {
      return;
    }
    if (this.pagoMovilForm.invalid) {
      this.pagoMovilForm.markAllAsTouched();
      return;
    }
    this.finish(
      this.checkout.placePagoMovilOrder({
        items: this.items(),
        shipping: this.details.getRawValue(),
        ...this.pagoMovilForm.getRawValue(),
        ...(this.appliedPromoCode() ? { promoCode: this.appliedPromoCode()! } : {}),
      }),
    );
  }

  /**
   * Sends the customer to Binance to pay. The bag is kept until the payment is confirmed
   * (on the page Binance sends them back to), so cancelling there loses nothing.
   */
  public payWithBinance(): void {
    if (this.isProcessing() || !this.validate()) {
      return;
    }
    this.isProcessing.set(true);
    this.checkout
      .createBinancePayment({
        items: this.items(),
        shipping: this.details.getRawValue(),
        ...(this.appliedPromoCode() ? { promoCode: this.appliedPromoCode()! } : {}),
      })
      .subscribe({
        next: (payment) => this.document.location.assign(payment.checkoutUrl),
        error: () => this.isProcessing.set(false),
      });
  }

  public removeLine(variantId: string): void {
    this.cart.remove(variantId);
  }

  public applyPromoCode(): void {
    const normalized = normalizePromoCode(this.promoInput.value);
    if (!normalized || this.promoApplying() || this.isEmpty()) {
      return;
    }
    this.validateAndApplyPromo(normalized, false);
  }

  public removePromoCode(): void {
    this.promoDismissed.set(true);
    this.appliedPromoCode.set(null);
    this.autoAppliedFromLink.set(false);
    this.promoErrorKey.set(null);
    this.promoInput.setValue('');
    this.referral.clearCode();
  }

  public submitContactOrder(): void {
    if (this.isProcessing() || !this.validate()) {
      return;
    }
    this.finish(
      this.checkout.placeContactOrder({
        items: this.items(),
        shipping: this.details.getRawValue(),
        contactChannel: this.contactChannel.value,
        ...(this.appliedPromoCode() ? { promoCode: this.appliedPromoCode()! } : {}),
      }),
    );
  }

  private validateAndApplyPromo(code: string, fromLink: boolean): void {
    this.promoApplying.set(true);
    this.promoErrorKey.set(null);
    this.checkout
      .quote(this.items(), code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (quoted) => {
          this.promoApplying.set(false);
          const applied = quoted.promo?.code ?? code;
          this.appliedPromoCode.set(applied);
          this.promoInput.setValue(applied);
          this.autoAppliedFromLink.set(fromLink);
        },
        error: (err: unknown) => {
          this.promoApplying.set(false);
          if (fromLink) {
            this.promoDismissed.set(true);
            this.referral.clearCode();
          }
          const apiCode = err instanceof HttpErrorResponse ? problemOf(err)?.code : undefined;
          this.promoErrorKey.set(apiCode ? `errors.code.${apiCode}` : 'errors.unexpected');
        },
      });
  }

  public continueFromContact(): void {
    if (!this.contactValid()) {
      this.touchContact();
      return;
    }
    this.activeStep.set(2);
  }

  public continueFromShipping(): void {
    if (!this.shippingValid()) {
      this.touchShipping();
      return;
    }
    this.activeStep.set(3);
  }

  public goToStep(step: CheckoutStepId): void {
    if (step === 1) {
      this.activeStep.set(1);
      return;
    }
    if (!this.contactValid()) {
      this.touchContact();
      this.activeStep.set(1);
      return;
    }
    if (step === 2) {
      this.activeStep.set(2);
      return;
    }
    if (!this.shippingValid()) {
      this.touchShipping();
      this.activeStep.set(2);
      return;
    }
    this.activeStep.set(3);
  }

  private touchContact(): void {
    this.details.controls.email.markAsTouched();
    this.details.controls.firstName.markAsTouched();
    this.details.controls.lastName.markAsTouched();
    this.details.controls.phone.markAsTouched();
    this.details.controls.documentId.markAsTouched();
  }

  private touchShipping(): void {
    this.details.controls.state.markAsTouched();
    this.details.controls.address.markAsTouched();
  }

  private validate(): boolean {
    if (this.summary() === null) {
      this.notifications.error(this.quoteErrorKey() ?? 'public.checkout.quote_pending');
      return false;
    }
    if (!this.details.valid) {
      this.details.markAllAsTouched();
      this.activeStep.set(this.contactValid() ? 2 : 1);
      this.notifications.error('public.checkout.fill_details');
      return false;
    }
    if (!this.termsAccepted()) {
      this.termsMissing.set(true);
      this.notifications.error('public.terms.accept_required');
      return false;
    }
    return true;
  }

  public acceptTerms(accepted: boolean): void {
    this.termsAccepted.set(accepted);
    if (accepted) {
      this.termsMissing.set(false);
    }
  }

  /**
   * Not tied to the page's lifetime on purpose: once the money moved, the answer must be handled
   * (bag emptied, confirmation shown) even if the customer navigated away meanwhile.
   */
  private finish(order$: Observable<Order>): void {
    this.isProcessing.set(true);
    order$.subscribe({
      next: (order) => {
        this.cart.clear();
        this.referral.clearCode();
        this.router
          .navigate(['/checkout/confirmation', order.id])
          .catch(() => undefined)
          .finally(() => this.isProcessing.set(false));
      },
      error: () => this.isProcessing.set(false),
    });
  }
}
