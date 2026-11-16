import { Component, input, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { Product } from '../../../core/model/catalog.model';
import { ProductCardComponent } from '../product-card/product-card.component';
import { WishlistComponent } from './wishlist.component';

@Component({ selector: 'cs-product-card', standalone: true, template: '<button type="button">{{ product().name }}</button>' })
class CardStub {
  public readonly product = input.required<Product>();
}

const product = (id: string) => ({ id, name: `Product ${id}` }) as Product;

describe('WishlistComponent', () => {
  let fixture: ComponentFixture<WishlistComponent>;
  let products: ReturnType<typeof signal<Product[]>>;
  let loaded: ReturnType<typeof signal<boolean>>;
  let failed: ReturnType<typeof signal<boolean>>;
  let load: ReturnType<typeof vi.fn>;

  const html = () => fixture.nativeElement as HTMLElement;
  const open = () => {
    fixture = TestBed.createComponent(WishlistComponent);
    fixture.detectChanges();
  };

  beforeEach(() => {
    products = signal<Product[]>([]);
    loaded = signal(true);
    failed = signal(false);
    load = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [provideRouter([]), { provide: WishlistStore, useValue: { products, loaded, failed, load } }],
    }).overrideComponent(WishlistComponent, { remove: { imports: [ProductCardComponent] }, add: { imports: [CardStub] } });
  });

  it('reads the list again on arrival', () => {
    open();

    expect(load).toHaveBeenCalledOnce();
  });

  it('shows each saved product as a card', () => {
    products.set([product('p-1'), product('p-2')]);
    open();

    const cards = Array.from(html().querySelectorAll('cs-product-card'));
    expect(cards.map((card) => card.textContent?.trim())).toEqual(['Product p-1', 'Product p-2']);
    expect(html().querySelector('.wishlist__empty')).toBeNull();
  });

  it('says there is nothing saved, with a way to the shop', () => {
    open();

    expect(html().querySelector('.wishlist__empty')?.textContent).toContain('wishlist.empty');
    expect(html().querySelector('.wishlist__empty a')?.getAttribute('href')).toBe('/shop');
  });

  it('does not say the list is empty while it is still being read', () => {
    loaded.set(false);
    open();

    expect(html().querySelector('.wishlist__empty')).toBeNull();
    expect(html().querySelector('.wishlist__status')?.textContent).toContain('wishlist.loading');
  });

  describe('when the list could not be read', () => {
    beforeEach(() => {
      loaded.set(false);
      failed.set(true);
    });

    it('says so, instead of loading forever or claiming the list is empty', () => {
      open();

      expect(html().querySelector('.wishlist__failed [role="alert"]')?.textContent).toContain('wishlist.load_failed');
      expect(html().querySelector('.wishlist__status')).toBeNull();
      expect(html().querySelector('.wishlist__empty')).toBeNull();
    });

    it('reads the list again with the retry button, which is one more reading after the one on arrival', () => {
      open();
      load.mockClear();

      html().querySelector<HTMLButtonElement>('.wishlist__retry')!.click();

      expect(load).toHaveBeenCalledOnce();
    });

    it('shows the list as soon as a reading works', () => {
      products.set([product('p-1')]);
      open();

      loaded.set(true);
      failed.set(false);
      fixture.detectChanges();

      expect(html().querySelectorAll('cs-product-card')).toHaveLength(1);
      expect(html().querySelector('.wishlist__failed')).toBeNull();
    });
  });

  it('moves the focus to the title when the card that had it goes away, so it is not lost', async () => {
    products.set([product('p-1'), product('p-2')]);
    open();
    document.body.appendChild(html());
    const button = html().querySelector<HTMLButtonElement>('cs-product-card button')!;
    button.focus();
    expect(document.activeElement).toBe(button);

    products.set([product('p-2')]);
    fixture.detectChanges();
    await fixture.whenStable();
    TestBed.tick();

    expect(document.activeElement).toBe(html().querySelector('.wishlist__title'));
    html().remove();
  });

  it('leaves the focus where it is when something else has it', async () => {
    products.set([product('p-1'), product('p-2')]);
    open();
    document.body.appendChild(html());
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    products.set([product('p-2')]);
    fixture.detectChanges();
    await fixture.whenStable();
    TestBed.tick();

    expect(document.activeElement).toBe(input);
    input.remove();
    html().remove();
  });

  it('drops a card when it is taken off the list', () => {
    products.set([product('p-1'), product('p-2')]);
    open();

    products.set([product('p-2')]);
    fixture.detectChanges();

    expect(html().querySelectorAll('cs-product-card')).toHaveLength(1);
  });

  it('says what the screen is for with the hint style of the rest of the app', () => {
    open();

    expect(html().querySelector('.wishlist__subtitle')?.classList.contains('hint')).toBe(true);
  });
});
