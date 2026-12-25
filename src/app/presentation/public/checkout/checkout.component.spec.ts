import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartStore } from '../../../application/state/cart.store';
import { ReferralStore } from '../../../application/state/referral.store';
import { Quote } from '../../../core/model/checkout';
import { Order, PaymentMethod, ShippingDetails } from '../../../core/model/sales.model';
import { AuthRepository } from '../../../core/ports/auth.repository';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { PaymentGateway } from '../../../core/ports/payment.gateway';
import { ProfileRepository } from '../../../core/ports/profile.repository';
import { SessionStoragePort } from '../../../core/ports/token-storage.port';
import { NotificationService } from '../../shared/services/notification.service';
import { CheckoutComponent } from './checkout.component';

const details: ShippingDetails = {
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Lopez',
  phone: '0412 555 1234',
  documentId: 'V12345678',
  address: 'Av. Principal 1',
  city: 'Caracas',
  state: 'Distrito Capital',
  zip: '1010',
  country: 'VE',
};

const line = { productId: 'p1', variantId: 'v1', name: 'Tee', image: '', unitPrice: 40, quantity: 1 };
const quote = {
  lines: [line],
  itemTotal: 40,
  promoDiscount: 0,
  promo: null,
  shippingCost: 5.99,
  total: 45.99,
  currency: 'USD',
} as unknown as Quote;

describe('CheckoutComponent terms', () => {
  let placeContactOrder: ReturnType<typeof vi.fn>;
  let quoteMock: ReturnType<typeof vi.fn>;
  let error: ReturnType<typeof vi.fn>;

  const open = async (step: 1 | 2 | 3 = 3) => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.method.set(PaymentMethod.Contact);
    if (step === 3) {
      page.details.setValue(details);
      page.goToStep(3);
      fixture.detectChanges();
    }
    return { fixture, page };
  };

  beforeEach(() => {
    placeContactOrder = vi.fn(() => of({ id: 'o1' } as Order));
    quoteMock = vi.fn((_items: unknown, promoCode?: string) =>
      promoCode === 'MARIA10'
        ? of({
            ...quote,
            promoDiscount: 4,
            promo: { code: 'MARIA10', discountType: 'percentage', discountValue: 10, discountAmount: 4 },
            total: 41.99,
          })
        : promoCode === 'BADCODE'
          ? throwError(() => new HttpErrorResponse({ status: 422, error: { code: 'promo_code_not_found' } }))
          : of(quote),
    );
    error = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: CartStore, useValue: { lines: signal([line]), refresh: vi.fn(), remove: vi.fn(), clear: vi.fn() } },
        { provide: ReferralStore, useValue: { code: signal<string | null>(null), isPromoter: signal(false), clearCode: vi.fn() } },
        { provide: PaymentGateway, useValue: { mountButtons: () => new Promise(() => undefined) } },
        {
          provide: CheckoutRepository,
          useValue: {
            getConfig: () => of({ currency: 'USD', freeShippingThreshold: 75, paypalClientId: null, binanceEnabled: false, pagoMovil: null }),
            quote: quoteMock,
            placeContactOrder,
          },
        },
        { provide: ProfileRepository, useValue: { get: () => of(details) } },
        { provide: AuthRepository, useValue: {} },
        { provide: SessionStoragePort, useValue: { read: () => null, write: () => undefined, clear: () => undefined, onExternalChange: () => () => undefined } },
        { provide: NotificationService, useValue: { success: vi.fn(), error } },
      ],
    });
  });

  it('shows no "taxes included" note in the order summary, but keeps the free shipping hint', async () => {
    const { fixture } = await open();
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('public.checkout.taxes_included');
    expect(text).toContain('public.checkout.free_shipping_hint');
  });

  it('does not place the order until the terms are accepted, and tells the customer why', async () => {
    const { fixture, page } = await open();

    page.submitContactOrder();
    fixture.detectChanges();

    expect(placeContactOrder).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('public.terms.accept_required');
    expect(page.termsMissing()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('public.terms.accept_required');
  });

  it('places the order once the terms are accepted, and clears the warning', async () => {
    const { page } = await open();
    page.submitContactOrder();
    expect(page.termsMissing()).toBe(true);

    page.acceptTerms(true);
    expect(page.termsMissing()).toBe(false);
    page.submitContactOrder();

    expect(placeContactOrder).toHaveBeenCalledOnce();
  });

  it('asks for the missing details first, before the terms', async () => {
    const { page } = await open();
    page.details.reset({ ...details, firstName: '' });

    page.submitContactOrder();

    expect(error).toHaveBeenCalledWith('public.checkout.fill_details');
    expect(page.termsMissing()).toBe(false);
  });

  it('blocks the PayPal button too, which validates through the same check', async () => {
    const { page } = await open();
    // The PayPal buttons call this same validation before opening the payment.
    const validate = () => (page as unknown as { validate: () => boolean }).validate();

    expect(validate()).toBe(false);
    page.acceptTerms(true);
    expect(validate()).toBe(true);
  });

  describe('what is left before paying', () => {
    const payButton = (fixture: Awaited<ReturnType<typeof open>>['fixture']) =>
      fixture.nativeElement.querySelector('.checkout__place') as HTMLButtonElement;

    it('lists the terms while they are not accepted, and the button stays off', async () => {
      const { fixture, page } = await open();
      fixture.detectChanges();

      expect(page.blockers()).toEqual(['public.checkout.missing_terms']);
      expect(fixture.nativeElement.querySelector('.checkout__blockers')?.textContent).toContain('public.checkout.missing_terms');
      expect(payButton(fixture).disabled).toBe(true);
    });

    it('lists the shipping details too when they are incomplete, before the terms', async () => {
      const { page } = await open();
      page.details.reset({ ...details, firstName: '' });

      expect(page.blockers()).toEqual(['public.checkout.missing_details', 'public.checkout.missing_terms']);
    });

    it('turns the button on, and the list away, once everything is filled in', async () => {
      const { fixture, page } = await open();
      page.acceptTerms(true);
      fixture.detectChanges();

      expect(page.blockers()).toEqual([]);
      expect(fixture.nativeElement.querySelector('.checkout__blockers')).toBeNull();
      expect(payButton(fixture).disabled).toBe(false);
    });

    it('asks for the payment details only when paying with Pago Móvil', async () => {
      const { page } = await open();
      page.acceptTerms(true);
      page.method.set(PaymentMethod.PagoMovil);

      expect(page.blockers()).toEqual(['public.checkout.missing_payment']);

      page.pagoMovilForm.setValue({ reference: '123456', bankCode: '0105', phone: '04141234567' });
      expect(page.blockers()).toEqual([]);
    });
  });

  describe('promo codes', () => {
    it('applies a valid promo code and forwards it when placing the order', async () => {
      const { fixture, page } = await open();
      page.promoInput.setValue('maria10');
      page.applyPromoCode();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(page.appliedPromoCode()).toBe('MARIA10');
      expect(page.summary()?.promoDiscount).toBe(4);
      expect(page.freeShippingRemaining()).toBe(39);

      page.acceptTerms(true);
      page.submitContactOrder();

      expect(placeContactOrder).toHaveBeenCalledWith(expect.objectContaining({ promoCode: 'MARIA10' }));
    });

    it('shows an inline error for an invalid promo code without losing the cart summary', async () => {
      const { fixture, page } = await open();
      page.promoInput.setValue('BADCODE');
      page.applyPromoCode();
      fixture.detectChanges();

      expect(page.appliedPromoCode()).toBeNull();
      expect(page.promoErrorKey()).toBe('errors.code.promo_code_not_found');
      expect(page.summary()?.total).toBe(45.99);
    });
  });

  describe('guided 3-step stepper', () => {
    it('starts on step 1 for guests, validates each step before advancing, and collapses completed summaries', async () => {
      const { fixture, page } = await open(1);

      expect(page.activeStep()).toBe(1);
      page.continueFromContact();
      expect(page.activeStep()).toBe(1);

      page.details.patchValue({
        email: details.email,
        firstName: details.firstName,
        lastName: details.lastName,
        phone: details.phone,
        documentId: details.documentId,
      });
      page.continueFromContact();
      fixture.detectChanges();

      expect(page.activeStep()).toBe(2);
      expect(page.contactStepState()).toBe('done');
      expect(page.contactSummary()).toContain('Ana Lopez');
      expect(page.contactSummary()).toContain('V12345678');

      page.continueFromShipping();
      expect(page.activeStep()).toBe(2);

      page.details.patchValue({ state: details.state, address: details.address });
      page.continueFromShipping();
      fixture.detectChanges();

      expect(page.activeStep()).toBe(3);
      expect(page.shippingStepState()).toBe('done');
      expect(page.shippingSummary()).toContain('Distrito Capital');
    });

    it('renders the free-shipping progress bar, quantity badge, mobile summary toggle, and trust strip', async () => {
      const { fixture } = await open(1);
      const root = fixture.nativeElement as HTMLElement;

      expect(root.querySelector('.checkout-summary__mobile-toggle')).not.toBeNull();
      expect(root.querySelector('.checkout-summary__qty')?.textContent?.trim()).toBe('1');
      expect(root.querySelector('.checkout-summary__progress-fill')).not.toBeNull();
      expect(root.querySelectorAll('.checkout-summary__trust-item').length).toBe(3);
    });
  });
});
