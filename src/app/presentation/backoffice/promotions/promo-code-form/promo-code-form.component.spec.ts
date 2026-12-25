import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PromoCode, PromoCodeInput, PromoDiscountType, Promoter } from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { FormScreen, configureFormScreen } from '../../backoffice-form.testing';
import { PromoCodeFormComponent } from './promo-code-form.component';

const promoter = {
  id: 'pr-1',
  name: 'María López',
  email: 'maria@example.com',
  userId: null,
  linkedUsername: null,
  defaultCommissionRate: 15,
  payoutMethod: null,
  payoutDetails: '',
  notes: '',
  active: true,
} as Promoter;

describe('PromoCodeFormComponent', () => {
  let screen: FormScreen;
  let savePromoCode: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<PromoCodeFormComponent>> => {
    const fixture = TestBed.createComponent(PromoCodeFormComponent);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    savePromoCode = vi.fn((input: PromoCodeInput) =>
      of({
        ...input,
        id: input.id ?? 'pc-new',
        description: input.description ?? '',
        promoterId: input.promoterId ?? null,
        promoterName: null,
        maxDiscount: input.maxDiscount ?? null,
        minOrderAmount: input.minOrderAmount ?? null,
        commissionRate: input.commissionRate ?? null,
        effectiveCommissionRate: input.commissionRate ?? 0,
        maxUses: input.maxUses ?? null,
        maxUsesPerCustomer: input.maxUsesPerCustomer ?? null,
        usesCount: 0,
        startsAt: input.startsAt ?? null,
        expiresAt: input.expiresAt ?? null,
      } as PromoCode),
    );
    screen = configureFormScreen([
      {
        provide: PromotionRepository,
        useValue: {
          listAllPromoters: () => of([promoter]),
          getPromoCode: () => of(null),
          savePromoCode,
        },
      },
    ]);
  });

  it('auto-fills the promoter default commission rate and generates a matching code', async () => {
    const fixture = await open();
    const page = fixture.componentInstance;

    page.form.controls.promoterId.setValue('pr-1');
    page.onPromoterChange('pr-1');
    expect(page.form.controls.commissionRate.value).toBe(15);

    page.generateCode();
    expect(page.form.controls.code.value).toMatch(/^MARIA-[A-Z0-9]{6}$/);
  });

  it('clears unsaved changes synchronously before navigating after creating a promo code', async () => {
    const fixture = await open();
    const page = fixture.componentInstance;

    let unsavedAtNavigation: boolean | null = null;
    screen.navigate.mockImplementation(() => {
      unsavedAtNavigation = screen.unsaved.hasUnsaved();
      return Promise.resolve(true);
    });

    page.generateCode();
    fixture.detectChanges();
    expect(screen.unsaved.hasUnsaved()).toBe(true);

    page.save();

    expect(savePromoCode).toHaveBeenCalledOnce();
    expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/promo-code', 'pc-new']);
    expect(unsavedAtNavigation).toBe(false);
  });
});
