import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PromoCode,
  PromoDiscountType,
  PromoterSummary,
} from '../../../../core/model/promotion.model';
import { PromotionRepository, RedemptionQuery } from '../../../../core/ports/promotion.repository';
import { FormScreen, configureFormScreen, typeInto } from '../../backoffice-form.testing';
import { RedemptionsListComponent } from './redemptions-list.component';

const promoters: PromoterSummary[] = [
  {
    id: 'pr-1',
    name: 'Ana Pérez',
    email: 'ana@example.com',
    userId: null,
    linkedUsername: null,
    defaultCommissionRate: 10,
    payoutMethod: null,
    payoutDetails: '',
    notes: '',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: '',
    updatedBy: '',
    stats: {
      totalRedemptions: 4,
      pendingAmount: 15,
      approvedAmount: 25,
      paidAmount: 60,
      totalEarned: 100,
      codesCount: 1,
    },
  },
  {
    id: 'pr-2',
    name: 'Luis Gómez',
    email: 'luis@example.com',
    userId: null,
    linkedUsername: null,
    defaultCommissionRate: 12,
    payoutMethod: null,
    payoutDetails: '',
    notes: '',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: '',
    updatedBy: '',
    stats: {
      totalRedemptions: 2,
      pendingAmount: 5,
      approvedAmount: 0,
      paidAmount: 20,
      totalEarned: 25,
      codesCount: 1,
    },
  },
];

const codes: PromoCode[] = [
  {
    id: 'pc-1',
    code: 'ANA10',
    description: 'Descuento Ana',
    promoterId: 'pr-1',
    promoterName: 'Ana Pérez',
    discountType: PromoDiscountType.Percentage,
    discountValue: 10,
    maxDiscount: null,
    minOrderAmount: null,
    commissionRate: 10,
    effectiveCommissionRate: 10,
    maxUses: null,
    maxUsesPerCustomer: null,
    usesCount: 4,
    startsAt: null,
    expiresAt: null,
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: '',
    updatedBy: '',
  },
  {
    id: 'pc-2',
    code: 'LUIS15',
    description: 'Descuento Luis',
    promoterId: 'pr-2',
    promoterName: 'Luis Gómez',
    discountType: PromoDiscountType.Percentage,
    discountValue: 15,
    maxDiscount: null,
    minOrderAmount: null,
    commissionRate: 12,
    effectiveCommissionRate: 12,
    maxUses: null,
    maxUsesPerCustomer: null,
    usesCount: 2,
    startsAt: null,
    expiresAt: null,
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: '',
    updatedBy: '',
  },
];

describe('RedemptionsListComponent', () => {
  let screen: FormScreen;
  let listRedemptions: ReturnType<typeof vi.fn>;

  const open = async (promoCodeId?: string): Promise<ComponentFixture<RedemptionsListComponent>> => {
    const fixture = TestBed.createComponent(RedemptionsListComponent);
    if (promoCodeId) {
      fixture.componentRef.setInput('promoCodeId', promoCodeId);
    }
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    listRedemptions = vi.fn((_query: RedemptionQuery) => of({ items: [], total: 0 }));
    screen = configureFormScreen([
      {
        provide: PromotionRepository,
        useValue: {
          listPromoters: () => of({ items: promoters, total: promoters.length }),
          listPromoCodes: () => of({ items: codes, total: codes.length }),
          listRedemptions,
          listPayouts: () => of({ items: [], total: 0 }),
        },
      },
    ]);
  });

  it('filters promo codes in the autocomplete, applies the selected code, and clears it', async () => {
    const fixture = await open();
    const page = fixture.componentInstance;
    const input = fixture.nativeElement.querySelector('input[matInput]') as HTMLInputElement;

    typeInto(input, 'luis');
    fixture.detectChanges();
    expect(page.filteredPromoCodes().map((item) => item.code)).toEqual(['LUIS15']);

    page.selectPromoCode('LUIS15');
    await screen.settle();
    expect(page.selectedPromoCodeId()).toBe('pc-2');
    expect(page.codeQuery()).toBe('LUIS15');
    expect(listRedemptions).toHaveBeenLastCalledWith(expect.objectContaining({ promoCodeId: 'pc-2', page: 1 }));

    page.clearPromoCode();
    await screen.settle();
    expect(page.selectedPromoCodeId()).toBe('');
    expect(page.codeQuery()).toBe('');
    expect(listRedemptions).toHaveBeenLastCalledWith(expect.objectContaining({ promoCodeId: undefined, page: 1 }));
  });

  it('syncs the autocomplete text when opened with a promoCodeId query input', async () => {
    const fixture = await open('pc-1');
    const page = fixture.componentInstance;

    expect(page.selectedPromoCodeId()).toBe('pc-1');
    expect(page.codeQuery()).toBe('ANA10');
    expect(listRedemptions).toHaveBeenCalledWith(expect.objectContaining({ promoCodeId: 'pc-1' }));
  });

  it('scopes KPIs and clears an incompatible code when switching promoter', async () => {
    const fixture = await open();
    const page = fixture.componentInstance;

    expect(page.kpis()).toEqual({ pending: 20, approved: 25, paid: 80, redemptions: 6 });

    page.selectPromoCode('LUIS15');
    page.setPromoterFilter('pr-1');
    await screen.settle();

    expect(page.selectedPromoCodeId()).toBe('');
    expect(page.codeQuery()).toBe('');
    expect(page.kpis()).toEqual({ pending: 15, approved: 25, paid: 60, redemptions: 4 });
  });
});
