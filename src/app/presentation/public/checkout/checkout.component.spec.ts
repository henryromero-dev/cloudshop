import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartStore } from '../../../application/state/cart.store';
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
  address: 'Av. Principal 1',
  city: 'Caracas',
  state: 'Distrito Capital',
  zip: '1010',
  country: 'VE',
};

const line = { productId: 'p1', variantId: 'v1', name: 'Tee', image: '', unitPrice: 40, quantity: 1 };
const quote = { lines: [line], itemTotal: 40, shippingCost: 5.99, total: 45.99, currency: 'USD' } as unknown as Quote;

describe('CheckoutComponent terms', () => {
  let placeContactOrder: ReturnType<typeof vi.fn>;
  let error: ReturnType<typeof vi.fn>;

  const open = async () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.method.set(PaymentMethod.Contact);
    page.details.setValue(details);
    return { fixture, page };
  };

  beforeEach(() => {
    placeContactOrder = vi.fn(() => of({ id: 'o1' } as Order));
    error = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: CartStore, useValue: { lines: signal([line]), refresh: vi.fn(), remove: vi.fn(), clear: vi.fn() } },
        { provide: PaymentGateway, useValue: { mountButtons: () => new Promise(() => undefined) } },
        {
          provide: CheckoutRepository,
          useValue: {
            getConfig: () => of({ currency: 'USD', freeShippingThreshold: 75, flatShippingCost: 5.99, paypalClientId: null, binanceEnabled: false, pagoMovil: null }),
            quote: () => of(quote),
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
});
