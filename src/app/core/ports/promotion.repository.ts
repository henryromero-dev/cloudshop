import { Observable } from 'rxjs';
import { Page, PageRequest } from '../model/page.model';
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
} from '../model/promotion.model';

export interface RedemptionQuery extends PageRequest {
  promoterId?: string;
  promoCodeId?: string;
  status?: RedemptionStatus;
}

export interface PayoutQuery extends PageRequest {
  promoterId?: string;
}

export abstract class PromotionRepository {
  abstract listPromoters(request: PageRequest): Observable<Page<PromoterSummary>>;
  abstract listAllPromoters(): Observable<Promoter[]>;
  abstract getPromoter(id: string): Observable<PromoterSummary | null>;
  abstract savePromoter(input: PromoterInput): Observable<Promoter>;
  abstract deletePromoter(id: string): Observable<void>;

  abstract listPromoCodes(request: PageRequest & { promoterId?: string }): Observable<Page<PromoCode>>;
  abstract getPromoCode(id: string): Observable<PromoCode | null>;
  abstract savePromoCode(input: PromoCodeInput): Observable<PromoCode>;
  abstract deletePromoCode(id: string): Observable<void>;

  abstract listRedemptions(query: RedemptionQuery): Observable<Page<PromoRedemption>>;
  abstract approveRedemption(id: string): Observable<PromoRedemption>;
  abstract cancelRedemption(id: string, reason?: string): Observable<PromoRedemption>;

  abstract listPayouts(query: PayoutQuery): Observable<Page<PromoterPayout>>;
  abstract createPayout(input: CreatePayoutInput): Observable<PromoterPayout>;

  abstract getReferralStatus(): Observable<{ isPromoter: boolean }>;
  abstract getMyReferralDashboard(): Observable<PromoterDashboard | null>;
  abstract listMyReferralRedemptions(
    query: PageRequest & { status?: RedemptionStatus },
  ): Observable<Page<PromoterReferralRedemption>>;
  abstract listMyReferralPayouts(request: PageRequest): Observable<Page<PromoterPayout>>;
}
