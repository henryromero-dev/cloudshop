import { describe, expect, it } from 'vitest';
import { PROMO_CODE_PATTERN, generatePromoCode, normalizePromoCode } from './promotion.model';

describe('promotion model helpers', () => {
  it('normalizes promo codes to uppercase without surrounding whitespace', () => {
    expect(normalizePromoCode('  maria-10 ')).toBe('MARIA-10');
  });

  it('generates valid uppercase ASCII codes using the promoter first name when given', () => {
    const withPromoter = generatePromoCode('María López');
    expect(withPromoter).toMatch(/^MARIA-[A-Z0-9]{6}$/);
    expect(PROMO_CODE_PATTERN.test(withPromoter)).toBe(true);

    const storeCampaign = generatePromoCode(null);
    expect(storeCampaign).toMatch(/^BD-[A-Z0-9]{6}$/);
    expect(PROMO_CODE_PATTERN.test(storeCampaign)).toBe(true);
  });
});
