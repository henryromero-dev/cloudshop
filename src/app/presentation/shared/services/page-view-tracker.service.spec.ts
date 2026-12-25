import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { AnalyticsRepository } from '../../../core/ports/analytics.repository';
import { CookieConsentService } from './cookie-consent.service';
import { PageViewTracker } from './page-view-tracker.service';

const Blank = class {};

describe('PageViewTracker', () => {
  let trackPageView: ReturnType<typeof vi.fn>;
  let admin: boolean;
  let consent: CookieConsentService;
  let router: Router;
  let tracker: PageViewTracker;

  const go = async (url: string) => {
    await router.navigateByUrl(url);
    TestBed.tick();
  };

  beforeEach(() => {
    localStorage.clear();
    admin = false;
    trackPageView = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          ['', 'shop', 'product/:id', 'login', 'checkout/pay', 'backoffice/dashboard'].map(
            (path) => ({ path, component: Blank }),
          ),
        ),
        { provide: AnalyticsRepository, useValue: { trackPageView, getSummary: vi.fn() } },
        { provide: AuthStore, useValue: { isAdmin: () => admin } },
      ],
    });
    consent = TestBed.inject(CookieConsentService);
    router = TestBed.inject(Router);
    tracker = TestBed.inject(PageViewTracker);
  });

  it('sends nothing until the visitor allows analytics', async () => {
    tracker.start();
    await go('/shop');

    expect(trackPageView).not.toHaveBeenCalled();
  });

  it('sends nothing after a refusal either', async () => {
    consent.rejectOptional();
    tracker.start();
    await go('/shop');

    expect(trackPageView).not.toHaveBeenCalled();
  });

  it('reports every page opened once the visitor accepted, without the query string', async () => {
    consent.acceptAll();
    tracker.start();
    await go('/shop?categoryId=7');
    await go('/product/abc');

    expect(trackPageView.mock.calls.map(([hit]) => hit.path)).toEqual(['/shop', '/product/abc']);
  });

  it('counts the page the visitor is on at the moment they accept', async () => {
    tracker.start();
    await go('/shop');
    expect(trackPageView).not.toHaveBeenCalled();

    consent.acceptAll();
    TestBed.tick();

    expect(trackPageView).toHaveBeenCalledTimes(1);
    expect(trackPageView.mock.calls[0][0].path).toBe('/shop');
  });

  it('stops reporting as soon as the visitor withdraws', async () => {
    consent.acceptAll();
    tracker.start();
    await go('/shop');

    consent.save(false);
    await go('/product/abc');

    expect(trackPageView).toHaveBeenCalledTimes(1);
  });

  it('does not report the same page twice in a row', async () => {
    consent.acceptAll();
    tracker.start();
    await go('/shop?q=a');
    await go('/shop?q=b');

    expect(trackPageView).toHaveBeenCalledTimes(1);
  });

  it('leaves out the account, checkout and admin pages', async () => {
    consent.acceptAll();
    tracker.start();
    await go('/login');
    await go('/checkout/pay');
    await go('/backoffice/dashboard');

    expect(trackPageView).not.toHaveBeenCalled();
  });

  it('does not count the owner browsing their own shop', async () => {
    admin = true;
    consent.acceptAll();
    tracker.start();
    await go('/shop');

    expect(trackPageView).not.toHaveBeenCalled();
  });

  it('keeps going when the API fails: the visitor must never notice', async () => {
    trackPageView.mockReturnValueOnce(throwError(() => new Error('down')));
    consent.acceptAll();
    tracker.start();

    await go('/shop');
    await go('/product/abc');

    expect(trackPageView).toHaveBeenCalledTimes(2);
  });

  it('is safe to start twice', async () => {
    consent.acceptAll();
    tracker.start();
    tracker.start();
    await go('/shop');

    expect(trackPageView).toHaveBeenCalledTimes(1);
  });

  it('forwards normalized ?ref= codes and drops invalid ones', async () => {
    consent.acceptAll();
    tracker.start();
    await go('/shop?ref=maria-10');
    await go('/product/abc?ref=!');

    expect(trackPageView.mock.calls[0][0]).toMatchObject({ path: '/shop', referralCode: 'MARIA-10' });
    expect(trackPageView.mock.calls[1][0].referralCode).toBeUndefined();
  });
});
