import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { CartStore } from '../../../application/state/cart.store';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { Color, Product, Size, Variant } from '../../../core/model/catalog.model';
import { CartToastService } from '../cart-toast/cart-toast.service';
import { ProductCardComponent } from './product-card.component';

const black: Color = { id: 'c-black', name: 'Black', code: 'BLK', hex: '#000000' };
const pink: Color = { id: 'c-pink', name: 'Pink', code: 'PNK', hex: '#e6177e' };
const small: Size = { id: 's-s', name: 'Small', code: 'S' };
const medium: Size = { id: 's-m', name: 'Medium', code: 'M' };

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

const tee = {
  id: 'p-1',
  name: 'Classic Tee',
  brand: 'Nimbus',
  mainImage: 'main.png',
  isNew: false,
  variants: [variant('black-s', black, small), variant('pink-m', pink, medium, { stock: 0 })],
} as unknown as Product;

describe('ProductCardComponent', () => {
  let add: ReturnType<typeof vi.fn>;
  let show: ReturnType<typeof vi.fn>;

  const open = () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', tee);
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    add = vi.fn();
    show = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [provideRouter([]), { provide: WishlistStore, useValue: { has: () => false, toggle: vi.fn(), count: signal(0), products: signal([]), loaded: signal(true), load: vi.fn() } }, { provide: AuthStore, useValue: { isAuthenticated: signal(false) } }, { provide: CartStore, useValue: { add } }, { provide: CartToastService, useValue: { show } }],
    });
  });

  it('has the heart to save the product to the wishlist, over its picture', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', tee);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.product-card__media .product-card__wishlist button')).not.toBeNull();
  });

  it('shows the stars of the product when it has reviews, and nothing when it has none', () => {
    const show = (rating: object) => {
      const fixture = TestBed.createComponent(ProductCardComponent);
      fixture.componentRef.setInput('product', { ...tee, ...rating });
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    const rated = show({ ratingAverage: 4.5, ratingCount: 8 });
    expect(rated.querySelector('.product-card__rating')?.textContent).toContain('(8)');

    expect(show({ ratingAverage: 0, ratingCount: 0 }).querySelector('.product-card__rating')).toBeNull();
  });

  it('links the product name to its page, opening on the variant that is selected', () => {
    const fixture = open();
    const link = fixture.nativeElement.querySelector('a.product-card__link') as HTMLAnchorElement;

    expect(link.textContent?.trim()).toBe('Classic Tee');
    expect(link.getAttribute('href')).toBe('/product/p-1?variant=black-s');

    fixture.componentInstance.selectedColorId.set('c-pink');
    fixture.detectChanges();

    expect(link.getAttribute('href')).toBe('/product/p-1?variant=pink-m');
  });

  it('keeps the cart button and the options outside the link, so pressing them does not open the page', () => {
    const fixture = open();
    const root = fixture.nativeElement as HTMLElement;
    const link = root.querySelector('a.product-card__link') as HTMLAnchorElement;

    expect(root.querySelectorAll('a')).toHaveLength(1);
    expect(link.contains(root.querySelector('.product-card__add'))).toBe(false);
    expect(link.contains(root.querySelector('.product-card__color'))).toBe(false);
  });

  it('adds the selected variant to the cart', () => {
    const fixture = open();

    (fixture.nativeElement.querySelector('.product-card__add') as HTMLButtonElement).click();

    expect(add).toHaveBeenCalledWith({ productId: 'p-1', variantId: 'black-s', name: 'Tee black-s', image: 'img-black-s', unitPrice: 40, quantity: 1 });
    expect(show).toHaveBeenCalledWith({ name: 'Tee black-s', image: 'img-black-s' });
  });

  it('does not add a variant that is out of stock', () => {
    const fixture = open();
    fixture.componentInstance.selectedColorId.set('c-pink');
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.product-card__add') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fixture.componentInstance.addToCart();

    expect(add).not.toHaveBeenCalled();
  });
});
