import { describe, expect, it } from 'vitest';
import { MAX_ITEM_QUANTITY, hasIssues, itemIssues } from './order-item-rules';

const line = (overrides: Partial<{ quantity: number; discount: number; tax: number }> = {}) => ({ quantity: 1, discount: 0, tax: 0, ...overrides });

describe('itemIssues', () => {
  it('accepts a normal line, and the limits the API accepts', () => {
    expect(hasIssues(itemIssues(line()))).toBe(false);
    expect(hasIssues(itemIssues(line({ quantity: MAX_ITEM_QUANTITY, discount: 100, tax: 100 })))).toBe(false);
    expect(hasIssues(itemIssues(line({ discount: 12.5, tax: 0.01 })))).toBe(false);
  });

  it.each([0, -1, 1.5, Number.NaN, MAX_ITEM_QUANTITY + 1])('refuses a quantity of %s: it has to be a whole number from 1 to the maximum', (quantity) => {
    expect(itemIssues(line({ quantity }))).toEqual({ quantity: true, discount: false, tax: false });
  });

  it.each([-0.01, 100.01, 12.345, Number.NaN])('refuses a percentage of %s, for discount and for tax alike', (value) => {
    expect(itemIssues(line({ discount: value }))).toEqual({ quantity: false, discount: true, tax: false });
    expect(itemIssues(line({ tax: value }))).toEqual({ quantity: false, discount: false, tax: true });
  });

  it('flags each field on its own', () => {
    expect(itemIssues(line({ quantity: 0, tax: 200 }))).toEqual({ quantity: true, discount: false, tax: true });
  });
});
