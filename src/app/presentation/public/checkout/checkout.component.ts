import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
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
import { Observable, firstValueFrom } from 'rxjs';
import { AuthStore } from '../../../application/state/auth.store';
import { CartStore } from '../../../application/state/cart.store';
import { CartItem } from '../../../core/model/checkout';
import { EMPTY_PROFILE } from '../../../core/model/profile.model';
import { ContactChannel, Order, PaymentMethod } from '../../../core/model/sales.model';
import { VENEZUELA_BANKS, VENEZUELA_MOBILE_PHONE } from '../../../core/model/venezuela.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { PaymentGateway } from '../../../core/ports/payment.gateway';
import { ProfileRepository } from '../../../core/ports/profile.repository';
import { problemOf } from '../../../infrastructure/http/http-error';
import { CustomerDetailsFormComponent } from '../../shared/components/customer-details-form/customer-details-form.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { LocalizedBolivaresPipe } from '../../shared/pipes/localized-bolivares.pipe';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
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
    LocalizedCurrencyPipe,
    LocalizedBolivaresPipe,
    LoadingOverlayComponent,
    CustomerDetailsFormComponent,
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

  public readonly lang = inject(LanguageService).active;
  public readonly methods = PaymentMethod;
  public readonly channels = Object.values(ContactChannel);

  public readonly details = createCustomerDetailsForm(this.formBuilder);
  public readonly contactChannel = new FormControl<ContactChannel>(ContactChannel.Email, {
    nonNullable: true,
  });

  private readonly document = inject(DOCUMENT);

  public readonly method = signal<PaymentMethod>(PaymentMethod.PayPal);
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
    params: () => (this.isEmpty() ? undefined : this.items()),
    stream: ({ params }) => this.checkout.quote(params),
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
  public readonly isFreeShipping = computed(() => (this.summary()?.shippingCost ?? 0) === 0);
  public readonly freeShippingRemaining = computed(() => {
    const threshold = this.config.value()?.freeShippingThreshold ?? 0;
    return Math.max(0, threshold - (this.summary()?.itemTotal ?? 0));
  });

  constructor() {
    // The bag may be days old: reprice it and drop what can no longer be bought before asking for a quote.
    this.cart.refresh();

    // Without a configured PayPal, start on the option that works instead of on an error message.
    effect(() => {
      if (this.paypalState() === 'unavailable') {
        this.method.set(PaymentMethod.Contact);
      }
    });

    effect(() => {
      const profile = this.profile.value();
      if (profile && this.details.pristine) {
        this.details.reset(toDetailsFormValue(profile));
        this.isUsingProfile.set(Boolean(profile.firstName || profile.address));
      } else if (!this.user() && this.isUsingProfile()) {
        this.details.reset(EMPTY_PROFILE);
        this.isUsingProfile.set(false);
      }
    });

    effect((onCleanup) => {
      const host = this.paypalHost()?.nativeElement;
      const config = this.config.value();
      if (!host || !config || this.isEmpty()) {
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
      .createBinancePayment({ items: this.items(), shipping: this.details.getRawValue() })
      .subscribe({
        next: (payment) => this.document.location.assign(payment.checkoutUrl),
        error: () => this.isProcessing.set(false),
      });
  }

  public removeLine(variantId: string): void {
    this.cart.remove(variantId);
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
      }),
    );
  }

  private validate(): boolean {
    if (this.summary() === null) {
      this.notifications.error(this.quoteErrorKey() ?? 'public.checkout.quote_pending');
      return false;
    }
    if (!this.details.valid) {
      this.details.markAllAsTouched();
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
        this.router
          .navigate(['/checkout/confirmation', order.id])
          .catch(() => undefined)
          .finally(() => this.isProcessing.set(false));
      },
      error: () => this.isProcessing.set(false),
    });
  }
}
