import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../application/state/auth.store';
import { WishlistStore } from '../../../../application/state/wishlist.store';
import { WishlistButtonComponent } from './wishlist-button.component';

describe('WishlistButtonComponent', () => {
  let fixture: ComponentFixture<WishlistButtonComponent>;
  let savedIds: ReturnType<typeof signal<string[]>>;
  let signedIn: boolean;
  let toggle: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  const button = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
  const open = (look: 'overlay' | 'outlined' = 'overlay') => {
    fixture = TestBed.createComponent(WishlistButtonComponent);
    fixture.componentRef.setInput('productId', 'p-1');
    fixture.componentRef.setInput('look', look);
    fixture.detectChanges();
  };

  beforeEach(() => {
    savedIds = signal<string[]>([]);
    signedIn = true;
    toggle = vi.fn();
    navigate = vi.fn(() => Promise.resolve(true));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        { provide: WishlistStore, useValue: { has: (id: string) => savedIds().includes(id), toggle } },
        { provide: AuthStore, useValue: { isAuthenticated: () => signedIn } },
        { provide: Router, useValue: { navigate, url: '/shop?page=2' } },
      ],
    });
  });

  it('is an empty heart that offers to add, while the product is not saved', () => {
    open();

    expect(button().textContent).toContain('favorite_border');
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(button().getAttribute('aria-label')).toBe('wishlist.add');
  });

  it('is a full heart that offers to remove, once it is saved', () => {
    savedIds.set(['p-1']);
    open();

    expect(button().textContent).toContain('favorite');
    expect(button().textContent).not.toContain('favorite_border');
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(button().getAttribute('aria-label')).toBe('wishlist.remove');
  });

  it('follows the list: saving it elsewhere fills the heart', () => {
    open();

    savedIds.set(['p-1']);
    fixture.detectChanges();

    expect(button().getAttribute('aria-pressed')).toBe('true');
  });

  it('saves or removes the product with a click', () => {
    open();

    button().click();

    expect(toggle).toHaveBeenCalledWith('p-1');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leads a visitor to the login, coming back to this page, instead of saving', () => {
    signedIn = false;
    open();

    button().click();

    expect(toggle).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/shop?page=2' } });
  });

  it('can sit next to a button, with a border, instead of over a picture', () => {
    open('outlined');

    expect(button().classList.contains('wishlist-button--outlined')).toBe(true);
  });
});
