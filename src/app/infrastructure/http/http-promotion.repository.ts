import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Page, PageRequest } from '../../core/model/page.model';
import {
  CreatePayoutInput,
  PromoCode,
  PromoCodeInput,
  PromoRedemption,
  Promoter,
  PromoterDashboard,
  PromoterInput,
  PromoterPayout,
  PromoterReferralRedemption,
  PromoterSummary,
  RedemptionStatus,
} from '../../core/model/promotion.model';
import { PayoutQuery, PromotionRepository, RedemptionQuery } from '../../core/ports/promotion.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';

@Injectable()
export class HttpPromotionRepository extends PromotionRepository {
  private readonly api = inject(ApiClient);

  public listPromoters(request: PageRequest): Observable<Page<PromoterSummary>> {
    return this.api.get<Page<PromoterSummary>>('/admin/promoters', {
      params: { page: request.page, pageSize: request.pageSize },
    });
  }

  public listAllPromoters(): Observable<Promoter[]> {
    return this.api.get<Promoter[]>('/admin/promoters/all');
  }

  public getPromoter(id: string): Observable<PromoterSummary | null> {
    return this.api.get<PromoterSummary>(`/admin/promoters/${id}`).pipe(nullIfNotFound());
  }

  public savePromoter(input: PromoterInput): Observable<Promoter> {
    const { id, ...body } = input;
    return id
      ? this.api.put<Promoter>(`/admin/promoters/${id}`, body)
      : this.api.post<Promoter>('/admin/promoters', body);
  }

  public deletePromoter(id: string): Observable<void> {
    return this.api.delete(`/admin/promoters/${id}`);
  }

  public listPromoCodes(request: PageRequest & { promoterId?: string }): Observable<Page<PromoCode>> {
    return this.api.get<Page<PromoCode>>('/admin/promo-codes', {
      params: {
        page: request.page,
        pageSize: request.pageSize,
        ...(request.promoterId ? { promoterId: request.promoterId } : {}),
      },
    });
  }

  public getPromoCode(id: string): Observable<PromoCode | null> {
    return this.api.get<PromoCode>(`/admin/promo-codes/${id}`).pipe(nullIfNotFound());
  }

  public savePromoCode(input: PromoCodeInput): Observable<PromoCode> {
    const { id, ...body } = input;
    return id
      ? this.api.put<PromoCode>(`/admin/promo-codes/${id}`, body)
      : this.api.post<PromoCode>('/admin/promo-codes', body);
  }

  public deletePromoCode(id: string): Observable<void> {
    return this.api.delete(`/admin/promo-codes/${id}`);
  }

  public listRedemptions(query: RedemptionQuery): Observable<Page<PromoRedemption>> {
    return this.api.get<Page<PromoRedemption>>('/admin/promo-redemptions', {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.promoterId ? { promoterId: query.promoterId } : {}),
        ...(query.promoCodeId ? { promoCodeId: query.promoCodeId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
    });
  }

  public approveRedemption(id: string): Observable<PromoRedemption> {
    return this.api.post<PromoRedemption>(`/admin/promo-redemptions/${id}/approve`);
  }

  public cancelRedemption(id: string, reason = ''): Observable<PromoRedemption> {
    return this.api.post<PromoRedemption>(`/admin/promo-redemptions/${id}/cancel`, { reason });
  }

  public listPayouts(query: PayoutQuery): Observable<Page<PromoterPayout>> {
    return this.api.get<Page<PromoterPayout>>('/admin/promoter-payouts', {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.promoterId ? { promoterId: query.promoterId } : {}),
      },
    });
  }

  public createPayout(input: CreatePayoutInput): Observable<PromoterPayout> {
    return this.api.post<PromoterPayout>('/admin/promoter-payouts', input);
  }

  public getReferralStatus(): Observable<{ isPromoter: boolean }> {
    return this.api.get<{ isPromoter: boolean }>('/referrals/status', {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  public getMyReferralDashboard(): Observable<PromoterDashboard | null> {
    return this.api.get<PromoterDashboard>('/referrals/me').pipe(nullIfNotFound());
  }

  public listMyReferralRedemptions(
    query: PageRequest & { status?: RedemptionStatus },
  ): Observable<Page<PromoterReferralRedemption>> {
    return this.api.get<Page<PromoterReferralRedemption>>('/referrals/me/redemptions', {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.status ? { status: query.status } : {}),
      },
    });
  }

  public listMyReferralPayouts(request: PageRequest): Observable<Page<PromoterPayout>> {
    return this.api.get<Page<PromoterPayout>>('/referrals/me/payouts', {
      params: { page: request.page, pageSize: request.pageSize },
    });
  }
}
