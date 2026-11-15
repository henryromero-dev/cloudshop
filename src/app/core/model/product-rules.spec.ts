import { describe, expect, it } from 'vitest';
import { PRODUCT_ISSUE_KEYS, productIssues } from './product-rules';

const variants = (...active: boolean[]) => active.map((isActive) => ({ active: isActive }));

describe('productIssues', () => {
  it('needs at least one variant, published or not', () => {
    expect(productIssues({ published: false, variants: [] })).toEqual(['variant_required']);
    expect(productIssues({ published: true, variants: [] })).toEqual(['variant_required']);
  });

  it('refuses to publish while the main variant, the first one, is not active', () => {
    expect(productIssues({ published: true, variants: variants(false, true) })).toEqual(['main_variant_active']);
  });

  it('accepts a published product whose main variant is active, whatever the others are', () => {
    expect(productIssues({ published: true, variants: variants(true, false) })).toEqual([]);
  });

  it('does not mind an inactive main variant on a product that is not published', () => {
    expect(productIssues({ published: false, variants: variants(false) })).toEqual([]);
  });

  it('has a text for every issue', () => {
    expect(Object.keys(PRODUCT_ISSUE_KEYS).sort()).toEqual(['main_variant_active', 'variant_required']);
  });
});
