import { Injectable } from '@angular/core';
import { PROMO_CODE_PATTERN, normalizePromoCode } from '../../core/model/promotion.model';
import { ReferralStoragePort } from '../../core/ports/referral-storage.port';

const STORAGE_KEY = 'baddies.referral';

@Injectable()
export class LocalReferralStorage extends ReferralStoragePort {
  public read(): string | null {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      if (!value) {
        return null;
      }
      const normalized = normalizePromoCode(value);
      return PROMO_CODE_PATTERN.test(normalized) ? normalized : null;
    } catch {
      return null;
    }
  }

  public write(code: string): void {
    try {
      const normalized = normalizePromoCode(code);
      if (PROMO_CODE_PATTERN.test(normalized)) {
        localStorage.setItem(STORAGE_KEY, normalized);
      }
    } catch {
      return;
    }
  }

  public clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  }
}
