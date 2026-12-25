import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, PLATFORM_ID, effect, inject, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { EMPTY, catchError, filter } from 'rxjs';
import { AuthStore } from '../../../application/state/auth.store';
import { PROMO_CODE_PATTERN, normalizePromoCode } from '../../../core/model/promotion.model';
import { AnalyticsRepository } from '../../../core/ports/analytics.repository';
import { CookieConsentService } from './cookie-consent.service';

/** Pages that belong to the account or the admin, not to browsing the shop: they are never measured. */
const NOT_MEASURED = [
  '/backoffice',
  '/login',
  '/register',
  '/checkout',
  '/profile',
  '/orders',
  '/maintenance',
];

/**
 * Reports each page a visitor opens, but only while they allow analytics: with no decision, or after a refusal,
 * nothing leaves the browser. The owner's own browsing is not counted.
 */
@Injectable({ providedIn: 'root' })
export class PageViewTracker {
  private readonly router = inject(Router);
  private readonly consent = inject(CookieConsentService);
  private readonly auth = inject(AuthStore);
  private readonly analytics = inject(AnalyticsRepository);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private started = false;
  private lastPath: string | null = null;
  /** Where the visit came from is only known for the first page; the rest is navigation inside the shop. */
  private firstPage = true;

  /** Safe to call more than once. Does nothing on the server. */
  public start(): void {
    if (!this.browser || this.started) {
      return;
    }
    this.started = true;
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.track(event.urlAfterRedirects));

    // A visitor who accepts while already on a page must count for that page too. The first run is skipped: at that
    // point the router may not have finished the first navigation, and that navigation reports itself.
    let first = true;
    effect(
      () => {
        const allowed = this.consent.analyticsAllowed();
        if (first) {
          first = false;
          return;
        }
        if (allowed) {
          untracked(() => this.track(this.router.url));
        }
      },
      { injector: this.injector },
    );
  }

  private track(url: string): void {
    const path = url.split(/[?#]/)[0] || '/';
    const query = url.includes('?') ? url.split('?')[1].split('#')[0] : '';
    const rawRef = query ? new URLSearchParams(query).get('ref') : null;
    const normalizedRef = rawRef ? normalizePromoCode(rawRef) : null;
    const referralCode = normalizedRef && PROMO_CODE_PATTERN.test(normalizedRef) ? normalizedRef : undefined;
    const dedupeKey = referralCode ? `${path}?ref=${referralCode}` : path;
    if (
      !this.consent.analyticsAllowed() ||
      this.auth.isAdmin() ||
      dedupeKey === this.lastPath ||
      NOT_MEASURED.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
    ) {
      return;
    }
    this.lastPath = dedupeKey;
    const referrer = this.firstPage ? this.document.referrer || undefined : undefined;
    this.firstPage = false;
    this.analytics
      .trackPageView({ path, referrer, ...(referralCode ? { referralCode } : {}) })
      .pipe(catchError(() => EMPTY))
      .subscribe();
  }
}
