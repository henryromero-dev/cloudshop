import { AuditInfo } from './catalog.model';

export const PromoDiscountType = {
  Percentage: 'percentage',
  Fixed: 'fixed',
} as const;
export type PromoDiscountType = (typeof PromoDiscountType)[keyof typeof PromoDiscountType];

export const RedemptionStatus = {
  None: 'none',
  Pending: 'pending',
  Approved: 'approved',
  Paid: 'paid',
  Cancelled: 'cancelled',
} as const;
export type RedemptionStatus = (typeof RedemptionStatus)[keyof typeof RedemptionStatus];

export const PayoutMethod = {
  PagoMovil: 'pago_movil',
  Binance: 'binance',
  PayPal: 'paypal',
  Other: 'other',
} as const;
export type PayoutMethod = (typeof PayoutMethod)[keyof typeof PayoutMethod];

export const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function generatePromoCode(promoterName?: string | null): string {
  const firstWord = (promoterName ?? '').trim().split(/\s+/)[0] ?? '';
  const prefix = firstWord
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return prefix.length >= 2 ? `${prefix}-${suffix}` : `BD-${suffix}`;
}

export function redemptionStatusBadgeClass(status: RedemptionStatus): string {
  switch (status) {
    case RedemptionStatus.Paid:
      return 'badge badge--success';
    case RedemptionStatus.Approved:
      return 'badge badge--info';
    case RedemptionStatus.Pending:
      return 'badge badge--warning';
    case RedemptionStatus.Cancelled:
      return 'badge badge--danger';
    default:
      return 'badge';
  }
}

export interface PromoterStats {
  pendingAmount: number;
  approvedAmount: number;
  paidAmount: number;
  totalEarned: number;
  totalRedemptions: number;
  codesCount: number;
}

export interface Promoter extends AuditInfo {
  id: string;
  name: string;
  email: string;
  userId: string | null;
  linkedUsername: string | null;
  defaultCommissionRate: number;
  payoutMethod: PayoutMethod | null;
  payoutDetails: string;
  notes: string;
  active: boolean;
}

export interface PromoterSummary extends Promoter {
  stats: PromoterStats;
}

export interface PromoterInput {
  id?: string;
  name: string;
  email: string;
  userLogin?: string | null;
  defaultCommissionRate: number;
  payoutMethod?: PayoutMethod | null;
  payoutDetails?: string;
  notes?: string;
  active: boolean;
}

export interface PromoCode extends AuditInfo {
  id: string;
  code: string;
  description: string;
  promoterId: string | null;
  promoterName: string | null;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  commissionRate: number | null;
  effectiveCommissionRate: number;
  maxUses: number | null;
  maxUsesPerCustomer: number | null;
  usesCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

export interface PromoCodeInput {
  id?: string;
  code: string;
  description?: string;
  promoterId?: string | null;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount?: number | null;
  commissionRate?: number | null;
  maxUses?: number | null;
  maxUsesPerCustomer?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  active: boolean;
}

export interface PromoRedemption extends AuditInfo {
  id: string;
  promoCodeId: string;
  promoterId: string | null;
  promoterName: string | null;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  orderTotal: number;
  userId: string | null;
  customerEmail: string;
  codeSnapshot: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  discountAmount: number;
  commissionableAmount: number;
  commissionRate: number;
  commissionAmount: number;
  status: RedemptionStatus;
  statusReason: string;
  approvedAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  payoutId: string | null;
  payoutReference: string | null;
}

export interface PromoterPayout extends AuditInfo {
  id: string;
  promoterId: string;
  promoterName: string;
  amount: number;
  method: PayoutMethod;
  reference: string;
  notes: string;
  paidAt: string;
  redemptionsCount: number;
}

export interface CreatePayoutInput {
  promoterId: string;
  redemptionIds?: string[];
  method: PayoutMethod;
  reference?: string;
  notes?: string;
}

export interface PromoterReferralRedemption {
  id: string;
  orderNumber: string;
  orderStatus: string;
  code: string;
  commissionableAmount: number;
  commissionRate: number;
  commissionAmount: number;
  status: RedemptionStatus;
  statusReason: string;
  createdAt: string;
  approvedAt: string | null;
  paidAt: string | null;
  payoutReference: string | null;
}

export interface PromoterReferralCode {
  id: string;
  code: string;
  description: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  effectiveCommissionRate: number;
  usesCount: number;
  maxUses: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

export interface PromoterDashboard {
  promoter: {
    id: string;
    name: string;
    email: string;
    defaultCommissionRate: number;
    payoutMethod: PayoutMethod | null;
    payoutDetails: string;
    active: boolean;
  };
  stats: PromoterStats;
  codes: PromoterReferralCode[];
  redemptions: PromoterReferralRedemption[];
  payouts: PromoterPayout[];
}
