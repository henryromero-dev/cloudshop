import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { CartStore } from '../../../application/state/cart.store';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { Category, Color, Product, Size, Variant } from '../../../core/model/catalog.model';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { ProductRepository } from '../../../core/ports/product.repository';
import { ReviewRepository } from '../../../core/ports/review.repository';
import { NotificationService } from '../../shared/services/notification.service';
import { CartToastService } from '../cart-toast/cart-toast.service';
import { ProductDetailComponent } from './product-detail.component';

const black: Color = { id: 'c-black', name: 'Black', code: 'BLK', hex: '#000000' };
const pink: Color = { id: 'c-pink', name: 'Pink', code: 'PNK', hex: '#e6177e' };
const small: Size = { id: 's-s', name: 'Small', code: 'S' };
const medium: Size = { id: 's-m', name: 'Medium', code: 'M' };

const variant = (id: string, color: Color, size: Size, overrides: Partial<Variant> = {}): Variant => ({
  id,
  name: `Tee ${id}`,
  sku: id.toUpperCase(),
  stock: 20,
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

const tee = (variants: Variant[]): Product =>
  ({
    id: 'p-1',
    name: 'Classic Tee',
    brand: 'Nimbus',
    description: 'Soft cotton.\nMade to last.',
    mainImage: 'main.png',
    isNew: true,
    categoryIds: ['cat-1'],
    variants,
  }) as unknown as Product;

const VARIANTS = [variant('black-s', black, small), variant('black-m', black, medium), variant('pink-m', pink, medium, { price: 80, discount: 25, stock: 3 })];
const categories = [
  { id: 'cat-1', name: 'Tees' },
  { id: 'cat-2', name: 'Hoodies' },
] as Category[];

describe('ProductDetailComponent', () => {
  let add: ReturnType<typeof vi.fn>;
  let show: ReturnType<typeof vi.fn>;
  let getPublishedById: ReturnType<typeof vi.fn>;

  const open = async (inputs: { id?: string; variant?: string } = { id: 'p-1' }) => {
    const fixture = TestBed.createComponent(ProductDetailComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    add = vi.fn();
    show = vi.fn();
    getPublishedById = vi.fn(() => of(tee(VARIANTS)));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: ProductRepository, useValue: { getPublishedById } },
        { provide: CategoryRepository, useValue: { listAll: () => of(categories) } },
        { provide: WishlistStore, useValue: { has: () => false, toggle: vi.fn(), count: signal(0), products: signal([]), loaded: signal(true), load: vi.fn() } },
        { provide: CartStore, useValue: { add } },
        { provide: CartToastService, useValue: { show } },
        { provide: AuthStore, useValue: { isAuthenticated: signal(false) } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
        {
          provide: ReviewRepository,
          useValue: {
            forProduct: () => of({ summary: { average: 0, count: 0, distribution: [0, 0, 0, 0, 0] }, reviews: { items: [], total: 0, page: 1, pageSize: 10 } }),
            mine: () => of({ review: null, canReview: false }),
          },
        },
      ],
    });
  });

  it('asks for the public product of the route, and shows its details', async () => {
    const fixture = await open();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(getPublishedById).toHaveBeenCalledWith('p-1');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Classic Tee');
    expect(text).toContain('Nimbus');
    expect(text).toContain('Soft cotton.');
    expect(text).not.toContain('BLACK-S');
    expect(text).toContain('public.product.new');
    expect(fixture.nativeElement.querySelector('.product-page__image').getAttribute('src')).toBe('img-black-s');
  });

  it('shows the stars of the product under its name when it has reviews, and nothing when it has none', async () => {
    getPublishedById.mockReturnValue(of({ ...tee(VARIANTS), ratingAverage: 4.5, ratingCount: 12 }));
    const fixture = await open();
    expect(fixture.nativeElement.querySelector('.product-page__rating cs-star-rating')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.product-page__rating')?.textContent).toContain('(12)');

    getPublishedById.mockReturnValue(of({ ...tee(VARIANTS), ratingAverage: 0, ratingCount: 0 }));
    const without = await open();
    expect(without.nativeElement.querySelector('.product-page__rating')).toBeNull();
  });

  describe('for search engines', () => {
    const block = () => document.head.querySelector<HTMLScriptElement>('script[data-structured="product"]');

    afterEach(() => block()?.remove());

    it('puts the product in the head with its price and its stars', async () => {
      getPublishedById.mockReturnValue(of({ ...tee(VARIANTS), ratingAverage: 4.5, ratingCount: 12 }));
      await open();

      const data = JSON.parse(block()?.textContent ?? '{}');
      expect(data['@type']).toBe('Product');
      expect(data.name).toBe('Classic Tee');
      expect(data.sku).toBe('BLACK-S');
      expect(data.offers.price).toBe('40.00');
      expect(data.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 12 });
    });

    it('says nothing about stars for a product without reviews', async () => {
      getPublishedById.mockReturnValue(of({ ...tee(VARIANTS), ratingAverage: 0, ratingCount: 0 }));
      await open();

      expect(JSON.parse(block()?.textContent ?? '{}')).not.toHaveProperty('aggregateRating');
    });

    it('takes it out of the head when the page closes', async () => {
      const fixture = await open();
      expect(block()).not.toBeNull();

      fixture.destroy();

      expect(block()).toBeNull();
    });
  });

  it('has the heart to save the product next to the button that adds it to the bag', async () => {
    const fixture = await open();

    expect(fixture.nativeElement.querySelector('.product-page__buy .product-page__add')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.product-page__buy cs-wishlist-button button')).not.toBeNull();
  });

  it('has the reviews of the product at the bottom of the page', async () => {
    const fixture = await open();

    expect(fixture.nativeElement.querySelector('cs-product-reviews #reviews')).not.toBeNull();
  });

  it('does not show the SKU of the variant: it is for the store, not for the customer', async () => {
    const fixture = await open();

    expect(fixture.nativeElement.textContent).not.toContain('BLACK-S');
    expect(fixture.nativeElement.textContent).not.toContain('public.product.sku');
  });

  it('has no empty details block when the product is in no category', async () => {
    getPublishedById.mockReturnValue(of({ ...tee(VARIANTS), categoryIds: [] }));
    const fixture = await open();

    expect(fixture.nativeElement.querySelector('.product-page__details')).toBeNull();
  });

  it('lists the categories of the product as links to the shop, and leaves the others out', async () => {
    const fixture = await open();
    const links = Array.from(fixture.nativeElement.querySelectorAll('.product-page__category')) as HTMLAnchorElement[];

    expect(links.map((link) => link.textContent?.trim())).toEqual(['Tees']);
    expect(links[0].getAttribute('href')).toBe('/shop?categoryId=cat-1');
  });

  it('lets the customer navigate the variants by color and size, as on the card', async () => {
    const fixture = await open();
    const root = fixture.nativeElement as HTMLElement;
    const swatches = Array.from(root.querySelectorAll('.product-page__color')) as HTMLButtonElement[];
    expect(swatches).toHaveLength(2);
    expect(root.textContent).toContain('Black');

    swatches[1].click();
    fixture.detectChanges();

    expect(root.querySelector('.product-page__image')?.getAttribute('src')).toBe('img-pink-m');
    expect(root.textContent).toContain('Pink');
    expect(root.textContent).toContain('-25%');
    expect(fixture.componentInstance.price()).toBe(60);
  });

  it('opens on the variant chosen on the card (?variant=)', async () => {
    const fixture = await open({ id: 'p-1', variant: 'pink-m' });

    expect(fixture.componentInstance.selectedVariant()?.id).toBe('pink-m');
    expect(fixture.componentInstance.selectedColorId()).toBe('c-pink');
  });

  it('falls back to the first variant when the one in the address does not exist', async () => {
    const fixture = await open({ id: 'p-1', variant: 'gone' });

    expect(fixture.componentInstance.selectedVariant()?.id).toBe('black-s');
  });

  it('adds the selected variant to the cart', async () => {
    const fixture = await open({ id: 'p-1', variant: 'pink-m' });

    (fixture.nativeElement.querySelector('.product-page__add') as HTMLButtonElement).click();

    expect(add).toHaveBeenCalledWith({ productId: 'p-1', variantId: 'pink-m', name: 'Tee pink-m', image: 'img-pink-m', unitPrice: 60, quantity: 1 });
    expect(show).toHaveBeenCalledWith({ name: 'Tee pink-m', image: 'img-pink-m' });
  });

  it('says how few are left when the stock is low', async () => {
    const fixture = await open({ id: 'p-1', variant: 'pink-m' });

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('public.product.low_stock');
  });

  it('blocks the cart button when there is no stock', async () => {
    getPublishedById.mockReturnValue(of(tee([variant('only', black, small, { stock: 0 })])));
    const fixture = await open();
    const button = fixture.nativeElement.querySelector('.product-page__add') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    fixture.componentInstance.addToCart();
    expect(add).not.toHaveBeenCalled();
  });

  it('says so, with a way back to the shop, when the product does not exist or is not published', async () => {
    getPublishedById.mockReturnValue(of(null));
    const fixture = await open({ id: 'gone' });
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('public.product.not_found');
    expect(root.querySelector('h1')).toBeNull();
    expect(root.querySelector('a[href="/shop"]')).not.toBeNull();
  });
});
