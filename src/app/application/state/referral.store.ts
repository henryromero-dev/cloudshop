import { Injectable, afterNextRender, effect, inject, signal, untracked } from '@angular/core';
import { catchError, of } from 'rxjs';
import { PROMO_CODE_PATTERN, normalizePromoCode } from '../../core/model/promotion.model';
import { PromotionRepository } from '../../core/ports/promotion.repository';
import { ReferralStoragePort } from '../../core/ports/referral-storage.port';
import { AuthStore } from './auth.store';

/**
 * Tracks a captured referral code (`?ref=CODE`) in the browser and whether the signed-in account has a promoter profile.
 * Browser storage is only touched after hydration so SSR and initial browser renders stay identical.
 */
@Injectable({ providedIn: 'root' })
export class ReferralStore {
  private readonly auth = inject(AuthStore);
  private readonly storage = inject(ReferralStoragePort, { optional: true });
  private readonly promotions = inject(PromotionRepository, { optional: true });

  private readonly codeState = signal<string | null>(null);
  private readonly promoterState = signal(false);
  private session = 0;

  public readonly code = this.codeState.asReadonly();
  public readonly isPromoter = this.promoterState.asReadonly();

  constructor() {
    afterNextRender(() => {
      const saved = this.storage?.read() ?? null;
      if (saved && !this.codeState()) {
        this.codeState.set(saved);
      }
    });

    effect(() => {
      const userId = this.auth.user()?.id ?? null;
      untracked(() => this.syncPromoterStatus(userId));
    });
  }

  public captureFromUrl(raw: string | null | undefined): void {
    if (!raw) {
      return;
    }
    const normalized = normalizePromoCode(raw);
    if (!PROMO_CODE_PATTERN.test(normalized)) {
      return;
    }
    this.codeState.set(normalized);
    this.storage?.write(normalized);
  }

  public clearCode(): void {
    this.codeState.set(null);
    this.storage?.clear();
  }

  private syncPromoterStatus(userId: string | null): void {
    this.session++;
    this.promoterState.set(false);
    if (!userId || !this.promotions) {
      return;
    }
    const currentSession = this.session;
    this.promotions
      .getReferralStatus()
      .pipe(catchError(() => of({ isPromoter: false })))
      .subscribe((result) => {
        if (currentSession === this.session) {
          this.promoterState.set(result.isPromoter);
        }
      });
  }
}
