import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CartStore } from '../../../application/state/cart.store';
import { Order } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { CheckoutBinanceComponent } from './checkout-binance.component';

const failure = (status: number, code: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { code } }));

describe('CheckoutBinanceComponent', () => {
  let answers: Observable<Order>[];
  let confirm: ReturnType<typeof vi.fn>;
  let clear: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  const open = async (ref?: string) => {
    const fixture = TestBed.createComponent(CheckoutBinanceComponent);
    if (ref) fixture.componentRef.setInput('ref', ref);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    return fixture.componentInstance;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    answers = [];
    confirm = vi.fn(() => answers.shift() ?? failure(422, 'payment_not_completed'));
    clear = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: CheckoutRepository, useValue: { confirmBinancePayment: confirm } },
        { provide: CartStore, useValue: { clear } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;
  });
  afterEach(() => vi.useRealTimers());

  it('shows the confirmation and empties the bag once the payment is confirmed', async () => {
    answers.push(of({ id: 'order-1' } as Order));
    const page = await open('abc');

    expect(confirm).toHaveBeenCalledWith('abc');
    expect(clear).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/checkout/confirmation', 'order-1'], { replaceUrl: true });
    expect(page.state()).toBe('checking');
  });

  it('keeps asking while Binance has not reported the payment, without emptying the bag', async () => {
    answers.push(failure(422, 'payment_not_completed'), failure(422, 'payment_not_completed'), of({ id: 'order-2' } as Order));
    const page = await open('abc');

    expect(page.state()).toBe('waiting');
    expect(clear).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3000);
    expect(confirm).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3000);

    expect(confirm).toHaveBeenCalledTimes(3);
    expect(navigate).toHaveBeenCalledWith(['/checkout/confirmation', 'order-2'], { replaceUrl: true });
    expect(clear).toHaveBeenCalledOnce();
  });

  it('stops after a while and lets the customer check again, keeping the bag', async () => {
    const page = await open('abc');
    await vi.advanceTimersByTimeAsync(3000 * 12);

    expect(confirm).toHaveBeenCalledTimes(10);
    expect(page.state()).toBe('timeout');
    expect(clear).not.toHaveBeenCalled();

    answers.push(of({ id: 'order-3' } as Order));
    page.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(navigate).toHaveBeenCalledWith(['/checkout/confirmation', 'order-3'], { replaceUrl: true });
  });

  it('explains a payment that cannot be accepted instead of waiting', async () => {
    answers.push(failure(409, 'amount_mismatch'));
    const page = await open('abc');

    expect(page.state()).toBe('failed');
    expect(page.errorKey()).toBe('errors.code.amount_mismatch');
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('does not ask anything when the address has no payment reference', async () => {
    const page = await open();

    expect(page.state()).toBe('missing');
    expect(confirm).not.toHaveBeenCalled();
  });
});
