import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PayoutMethod, PromoDiscountType, RedemptionStatus } from '../../core/model/promotion.model';
import { API_BASE_URL, SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { HttpPromotionRepository } from './http-promotion.repository';

describe('HttpPromotionRepository', () => {
  let http: HttpTestingController;
  let repository: HttpPromotionRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        HttpPromotionRepository,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpPromotionRepository);
  });

  afterEach(() => http.verify());

  it('checks promoter status quietly without raising error notifications', () => {
    let result: { isPromoter: boolean } | undefined;
    repository.getReferralStatus().subscribe((res) => (result = res));

    const req = http.expectOne('/api/referrals/status');
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(SKIP_ERROR_NOTIFICATION)).toBe(true);
    req.flush({ isPromoter: true });
    expect(result).toEqual({ isPromoter: true });
  });

  it('returns null when a non-promoter requests the referral dashboard (404)', () => {
    let result: unknown = 'pending';
    repository.getMyReferralDashboard().subscribe((res) => (result = res));

    const req = http.expectOne('/api/referrals/me');
    req.flush({ statusCode: 404, code: 'not_found' }, { status: 404, statusText: 'Not Found' });
    expect(result).toBeNull();
  });

  it('creates or updates a promo code depending on whether id is present', () => {
    repository
      .savePromoCode({
        code: 'MARIA10',
        discountType: PromoDiscountType.Percentage,
        discountValue: 10,
        active: true,
      })
      .subscribe();
    const createReq = http.expectOne('/api/admin/promo-codes');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      code: 'MARIA10',
      discountType: 'percentage',
      discountValue: 10,
      active: true,
    });
    createReq.flush({ id: 'pc-1' });

    repository
      .savePromoCode({
        id: 'pc-1',
        code: 'MARIA15',
        discountType: PromoDiscountType.Percentage,
        discountValue: 15,
        active: true,
      })
      .subscribe();
    const updateReq = http.expectOne('/api/admin/promo-codes/pc-1');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body.id).toBeUndefined();
    updateReq.flush({ id: 'pc-1' });
  });

  it('sends filter query params for redemptions and posts payouts', () => {
    repository
      .listRedemptions({ page: 2, pageSize: 20, promoterId: 'pr-1', status: RedemptionStatus.Approved })
      .subscribe();
    const listReq = http.expectOne(
      '/api/admin/promo-redemptions?page=2&pageSize=20&promoterId=pr-1&status=approved',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ items: [], total: 0, page: 2, pageSize: 20 });

    repository
      .createPayout({ promoterId: 'pr-1', method: PayoutMethod.Binance, reference: 'REF-1' })
      .subscribe();
    const payReq = http.expectOne('/api/admin/promoter-payouts');
    expect(payReq.request.method).toBe('POST');
    expect(payReq.request.body).toEqual({
      promoterId: 'pr-1',
      method: 'binance',
      reference: 'REF-1',
    });
    payReq.flush({ id: 'pay-1' });
  });

  it('requests server-paginated promoter redemptions and payouts', () => {
    repository
      .listMyReferralRedemptions({ page: 2, pageSize: 10, status: RedemptionStatus.Paid })
      .subscribe();
    const redReq = http.expectOne('/api/referrals/me/redemptions?page=2&pageSize=10&status=paid');
    expect(redReq.request.method).toBe('GET');
    redReq.flush({ items: [], total: 0, page: 2, pageSize: 10 });

    repository.listMyReferralPayouts({ page: 1, pageSize: 5 }).subscribe();
    const payReq = http.expectOne('/api/referrals/me/payouts?page=1&pageSize=5');
    expect(payReq.request.method).toBe('GET');
    payReq.flush({ items: [], total: 0, page: 1, pageSize: 5 });
  });
});
