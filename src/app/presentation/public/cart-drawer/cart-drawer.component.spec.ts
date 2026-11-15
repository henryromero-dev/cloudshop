import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartStore } from '../../../application/state/cart.store';
import { CartLine } from '../../../core/model/sales.model';
import { LanguageService } from '../../shared/services/language.service';
import { CartDrawerComponent } from './cart-drawer.component';

const line = (variantId: string, quantity = 1): CartLine => ({
  productId: 'p1',
  variantId,
  name: 'Tee',
  image: '',
  unitPrice: 20,
  quantity,
});

describe('CartDrawerComponent', () => {
  let lines: ReturnType<typeof signal<CartLine[]>>;
  let cart: { lines: typeof lines; count: ReturnType<typeof signal<number>>; total: ReturnType<typeof signal<number>>; clear: ReturnType<typeof vi.fn>; setQuantity: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
  let fixture: ComponentFixture<CartDrawerComponent>;

  const render = () => {
    fixture = TestBed.createComponent(CartDrawerComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    lines = signal<CartLine[]>([line('v1', 2)]);
    cart = { lines, count: signal(2), total: signal(40), clear: vi.fn(), setQuantity: vi.fn(), remove: vi.fn() };
    TestBed.configureTestingModule({
      imports: [CartDrawerComponent],
      providers: [
        provideRouter([{ path: 'checkout', children: [] }]),
        provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
        { provide: CartStore, useValue: cart },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });

  it('goes to the checkout from the footer', () => {
    const link = render().querySelector('.cart-drawer__checkout') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/checkout');
  });

  it('has no option to empty the bag, only the way to keep shopping', () => {
    const element = render();
    const footerButtons = Array.from(element.querySelectorAll('.cart-drawer__footer button'));
    expect(footerButtons).toHaveLength(1);
    expect(footerButtons[0].classList.contains('cart-drawer__continue')).toBe(true);
    expect(element.textContent).not.toContain('public.cart.clear');
  });

  it('shows keep shopping as the standard secondary button: outlined, with no tone class', () => {
    const button = render().querySelector('.cart-drawer__continue') as HTMLElement;
    expect(button.hasAttribute('mat-stroked-button') || button.classList.contains('mat-mdc-outlined-button')).toBe(true);
    expect(Array.from(button.classList).filter((name) => name.startsWith('tone--'))).toEqual([]);
  });

  it('still lets the customer change quantities and remove a line', () => {
    const element = render();
    (element.querySelectorAll('.cart-drawer__step')[1] as HTMLElement).click();
    expect(cart.setQuantity).toHaveBeenCalledWith('v1', 3);
    (element.querySelector('.cart-drawer__side .tone--danger') as HTMLElement).click();
    expect(cart.remove).toHaveBeenCalledWith('v1');
    expect(cart.clear).not.toHaveBeenCalled();
  });
});
