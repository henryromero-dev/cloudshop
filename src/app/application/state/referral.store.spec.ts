import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PromotionRepository } from '../../core/ports/promotion.repository';
import { ReferralStoragePort } from '../../core/ports/referral-storage.port';
import { AuthStore } from './auth.store';
import { ReferralStore } from './referral.store';

describe('ReferralStore', () => {
  let stored: string | null;
  let userSignal: ReturnType<typeof signal<{ id: string } | null>>;
  let getReferralStatus: ReturnType<typeof vi.fn>;
  let store: ReferralStore;

  beforeEach(() => {
    stored = null;
    userSignal = signal<{ id: string } | null>(null);
    getReferralStatus = vi.fn(() => of({ isPromoter: true }));

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { user: userSignal } },
        {
          provide: ReferralStoragePort,
          useValue: {
            read: () => stored,
            write: (code: string) => {
              stored = code;
            },
            clear: () => {
              stored = null;
            },
          },
        },
        { provide: PromotionRepository, useValue: { getReferralStatus } },
      ],
    });
    store = TestBed.inject(ReferralStore);
  });

  it('normalizes and persists valid referral codes and ignores invalid ones', () => {
    store.captureFromUrl('  maria10 ');
    expect(store.code()).toBe('MARIA10');
    expect(stored).toBe('MARIA10');

    store.captureFromUrl('x');
    expect(store.code()).toBe('MARIA10');

    store.clearCode();
    expect(store.code()).toBeNull();
    expect(stored).toBeNull();
  });

  it('syncs promoter status when a user signs in and resets on logout', () => {
    TestBed.flushEffects();
    expect(store.isPromoter()).toBe(false);
    expect(getReferralStatus).not.toHaveBeenCalled();

    userSignal.set({ id: 'u-1' });
    TestBed.flushEffects();
    expect(getReferralStatus).toHaveBeenCalledOnce();
    expect(store.isPromoter()).toBe(true);

    userSignal.set(null);
    TestBed.flushEffects();
    expect(store.isPromoter()).toBe(false);
  });
});
