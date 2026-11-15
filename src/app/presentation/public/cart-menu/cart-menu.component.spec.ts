import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartStore } from '../../../application/state/cart.store';
import { CartLine } from '../../../core/model/sales.model';
import { LanguageService } from '../../shared/services/language.service';
import { CartMenuComponent } from './cart-menu.component';

const line = (variantId: string): CartLine => ({
  productId: 'p1',
  variantId,
  name: 'Tee',
  image: '',
  unitPrice: 20,
  quantity: 2,
});

describe('CartMenuComponent', () => {
  let lines: ReturnType<typeof signal<CartLine[]>>;
  let open: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<CartMenuComponent>;

  const render = () => {
    fixture = TestBed.createComponent(CartMenuComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const checkout = (element: HTMLElement) => element.querySelector('.cart-menu__checkout') as HTMLAnchorElement | null;
  const popover = (element: HTMLElement) => element.querySelector('.cart-menu__popover') as HTMLElement;

  beforeEach(() => {
    lines = signal<CartLine[]>([line('v1')]);
    open = vi.fn();
    TestBed.configureTestingModule({
      imports: [CartMenuComponent],
      providers: [
        provideRouter([{ path: 'checkout', children: [] }]),
        provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
        { provide: CartStore, useValue: { lines, count: signal(2), total: signal(40) } },
        { provide: MatDialog, useValue: { open } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });

  it('offers the checkout straight from the preview, as a link to /checkout', () => {
    const link = checkout(render());
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('/checkout');
  });

  it('keeps the bag drawer one click away from the same preview', () => {
    const element = render();
    (element.querySelector('.cart-menu__view') as HTMLElement).click();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('offers no checkout when the bag is empty', () => {
    lines.set([]);
    const element = render();
    expect(checkout(element)).toBeNull();
    expect(element.querySelector('.cart-menu__empty')).not.toBeNull();
  });

  it('hides the preview after going to the checkout, and shows it again when the cursor comes back', async () => {
    const element = render();
    expect(popover(element).classList.contains('cart-menu__popover--dismissed')).toBe(false);

    checkout(element)?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(popover(element).classList.contains('cart-menu__popover--dismissed')).toBe(true);

    (element.querySelector('.cart-menu') as HTMLElement).dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(popover(element).classList.contains('cart-menu__popover--dismissed')).toBe(false);
  });
});
