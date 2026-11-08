import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { Color, Product, Size, Variant } from '../../../core/model/catalog.model';
import { createVariantSelection } from './variant-selection';

const black: Color = { id: 'c-black', name: 'Black', code: 'BLK', hex: '#000000' };
const pink: Color = { id: 'c-pink', name: 'Pink', code: 'PNK', hex: '#e6177e' };
const small: Size = { id: 's-s', name: 'Small', code: 'S' };
const medium: Size = { id: 's-m', name: 'Medium', code: 'M' };
const large: Size = { id: 's-l', name: 'Large', code: 'L' };

const variant = (id: string, color: Color, size: Size, overrides: Partial<Variant> = {}): Variant => ({
  id,
  name: `Tee ${id}`,
  sku: id.toUpperCase(),
  stock: 5,
  price: 40,
  discount: 0,
  tax: 0,
  image: `img-${id}`,
  isMain: false,
  active: true,
  zIndex: 0,
  color,
  size,
  gender: null,
  ...overrides,
});

const product = (variants: Variant[]): Product =>
  ({ id: 'p-1', name: 'Tee', mainImage: 'main.png', variants }) as unknown as Product;

const TEE = [
  variant('black-s', black, small),
  variant('black-m', black, medium),
  variant('pink-m', pink, medium, { discount: 25, price: 80 }),
  variant('pink-l', pink, large, { stock: 0 }),
];

describe('createVariantSelection', () => {
  it('starts on the first color and the first size of that color', () => {
    const selection = createVariantSelection(signal(product(TEE)));

    expect(selection.colorOptions().map((color) => color.id)).toEqual(['c-black', 'c-pink']);
    expect(selection.selectedColorId()).toBe('c-black');
    expect(selection.sizeOptions().map((size) => size.id)).toEqual(['s-s', 's-m']);
    expect(selection.selectedVariant()?.id).toBe('black-s');
    expect(selection.image()).toBe('img-black-s');
  });

  it('offers only the sizes of the chosen color, and goes back to its first size when the color changes', () => {
    const selection = createVariantSelection(signal(product(TEE)));
    selection.selectedSizeId.set('s-m');
    expect(selection.selectedVariant()?.id).toBe('black-m');

    selection.selectedColorId.set('c-pink');

    expect(selection.sizeOptions().map((size) => size.id)).toEqual(['s-m', 's-l']);
    expect(selection.selectedSizeId()).toBe('s-m');
    expect(selection.selectedVariant()?.id).toBe('pink-m');
  });

  it('prices the chosen variant with its discount, and reports its stock', () => {
    const selection = createVariantSelection(signal(product(TEE)));
    selection.selectedColorId.set('c-pink');

    expect(selection.discount()).toBe(25);
    expect(selection.price()).toBe(60);
    expect(selection.originalPrice()).toBe(80);
    expect(selection.inStock()).toBe(true);

    selection.selectedSizeId.set('s-l');
    expect(selection.stock()).toBe(0);
    expect(selection.inStock()).toBe(false);
  });

  it('ignores variants that are not active', () => {
    const selection = createVariantSelection(signal(product([variant('a', black, small, { active: false }), variant('b', pink, small)])));

    expect(selection.colorOptions().map((color) => color.id)).toEqual(['c-pink']);
    expect(selection.selectedVariant()?.id).toBe('b');
  });

  it('starts on the preferred variant when it exists, and falls back to the first one when it does not', () => {
    const preferred = signal<string | null>('pink-l');
    const selection = createVariantSelection(signal(product(TEE)), preferred);

    expect(selection.selectedColorId()).toBe('c-pink');
    expect(selection.selectedVariant()?.id).toBe('pink-l');

    preferred.set('does-not-exist');
    expect(selection.selectedVariant()?.id).toBe('black-s');
  });

  it('keeps the size of the preferred variant when the customer picks another color that has it', () => {
    const selection = createVariantSelection(signal(product(TEE)), signal('black-m'));
    expect(selection.selectedVariant()?.id).toBe('black-m');

    selection.selectedColorId.set('c-pink');

    expect(selection.selectedVariant()?.id).toBe('pink-m');
  });

  it('has nothing selected, and a zero price, for a product without variants or one not loaded yet', () => {
    for (const source of [product([]), null, undefined]) {
      const selection = createVariantSelection(signal(source));
      expect(selection.selectedVariant()).toBeNull();
      expect(selection.price()).toBe(0);
      expect(selection.inStock()).toBe(false);
    }
  });

  it('follows the product when it changes', () => {
    const current = signal<Product | null>(product(TEE));
    const selection = createVariantSelection(current);
    selection.selectedColorId.set('c-pink');

    current.set(product([variant('only', black, large)]));

    expect(selection.selectedColorId()).toBe('c-black');
    expect(selection.selectedVariant()?.id).toBe('only');
  });
});
