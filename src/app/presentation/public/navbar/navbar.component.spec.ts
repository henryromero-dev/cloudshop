import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { Category } from '../../../core/model/catalog.model';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { CategoriesDrawerComponent } from '../categories-drawer/categories-drawer.component';
import { CartMenuComponent } from '../cart-menu/cart-menu.component';
import { NavbarComponent } from './navbar.component';

@Component({ selector: 'cs-cart-menu', standalone: true, template: '' })
class CartMenuStub {}

const category = (id: string, name: string) => ({ id, name }) as Category;

describe('NavbarComponent categories menu', () => {
  let listAll: ReturnType<typeof vi.fn>;

  const open = async () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };
  const trigger = (fixture: Awaited<ReturnType<typeof open>>) =>
    fixture.nativeElement.querySelector('.navbar__link--menu') as HTMLButtonElement;
  const items = () =>
    Array.from(document.querySelectorAll<HTMLAnchorElement>('.navbar-mega__item'));

  beforeEach(() => {
    listAll = vi.fn(() =>
      of([category('2', 'Vestidos'), category('1', 'Accesorios'), category('3', 'Jeans')]),
    );
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: WishlistStore, useValue: { count: signal(0) } },
        { provide: CategoryRepository, useValue: { listAll } },
        {
          provide: AuthStore,
          useValue: { user: () => null, isAdmin: () => false, logout: () => undefined },
        },
      ],
    });
    TestBed.overrideComponent(NavbarComponent, {
      remove: { imports: [CartMenuComponent] },
      add: { imports: [CartMenuStub] },
    });
  });

  it('shows the Categories entry without fetching anything until it is opened', async () => {
    const fixture = await open();

    expect(trigger(fixture).textContent).toContain('public.navbar.categories');
    expect(listAll).not.toHaveBeenCalled();
  });

  it('lists every category alphabetically, each linking to the shop filtered by it, plus a link to all of them', async () => {
    const fixture = await open();

    trigger(fixture).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listAll).toHaveBeenCalledTimes(1);
    expect(
      items().map((link) => link.querySelector('.navbar-mega__name')?.textContent?.trim()),
    ).toEqual(['Accesorios', 'Jeans', 'Vestidos']);
    expect(items().map((link) => link.getAttribute('href'))).toEqual([
      '/shop?categoryId=1',
      '/shop?categoryId=3',
      '/shop?categoryId=2',
    ]);
    expect(document.querySelector('.navbar-mega__all')?.getAttribute('href')).toBe('/shop');
  });

  it('says so when there are no categories', async () => {
    listAll.mockReturnValue(of([]));
    const fixture = await open();

    trigger(fixture).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(items()).toHaveLength(0);
    expect(document.querySelector('.navbar-mega__note')?.textContent).toContain(
      'public.navbar.categories_empty',
    );
  });

  it('on phones the Categories link opens the drawer instead of the dropdown', async () => {
    const fixture = await open();
    const open$ = vi.spyOn(TestBed.inject(MatDialog), 'open').mockReturnValue(undefined as never);

    (fixture.nativeElement.querySelector('.navbar__link--drawer') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(open$).toHaveBeenCalledWith(
      CategoriesDrawerComponent,
      expect.objectContaining({
        panelClass: 'categories-drawer-panel',
        position: { top: '0', left: '0' },
      }),
    );
    // Opening it asks for the categories, like the dropdown does.
    expect(listAll).toHaveBeenCalledTimes(1);
  });
});

describe('NavbarComponent wishlist', () => {
  const open = async (signedIn: boolean, count = 0) => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: WishlistStore, useValue: { count: signal(count) } },
        { provide: CategoryRepository, useValue: { listAll: () => of([]) } },
        {
          provide: AuthStore,
          useValue: {
            user: () => (signedIn ? { id: 'u-1', displayName: 'Ana', role: 'customer' } : null),
            isAdmin: () => false,
            logout: () => undefined,
          },
        },
      ],
    });
    TestBed.overrideComponent(NavbarComponent, { remove: { imports: [CartMenuComponent] }, add: { imports: [CartMenuStub] } });
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };
  const openUserMenu = async (fixture: Awaited<ReturnType<typeof open>>) => {
    (fixture.nativeElement.querySelector('.navbar__user') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const entry = () => document.querySelector<HTMLAnchorElement>('.navbar__wishlist');

  it('has no heart in the bar itself: the wishlist is reached from the user menu', async () => {
    const fixture = await open(true, 3);

    expect(fixture.nativeElement.querySelector('.navbar__actions .navbar__wishlist')).toBeNull();
    expect(fixture.nativeElement.querySelector('.navbar__actions a[href="/wishlist"]')).toBeNull();
  });

  it('puts the wishlist in the user menu, between the profile and the orders', async () => {
    const fixture = await open(true, 0);

    await openUserMenu(fixture);

    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.mat-mdc-menu-panel a[mat-menu-item]')).map((link) => link.getAttribute('href'));
    expect(links.slice(0, 3)).toEqual(['/profile', '/wishlist', '/orders']);
    expect(entry()?.textContent).toContain('public.navbar.wishlist');
  });

  it('says how many products are saved with a small badge floating on the heart', async () => {
    const fixture = await open(true, 3);

    await openUserMenu(fixture);

    expect(entry()?.querySelector('.navbar__wish-icon .navbar__wish-badge')?.textContent?.trim()).toBe('3');
  });

  it.each([
    [99, '99'],
    [100, '+99'],
    [250, '+99'],
  ])('stops at 99: with %s saved the badge says %s', async (count, shown) => {
    const fixture = await open(true, count);

    await openUserMenu(fixture);

    expect(entry()?.querySelector('.navbar__wish-badge')?.textContent?.trim()).toBe(shown);
  });

  it('shows no number while nothing is saved', async () => {
    const fixture = await open(true, 0);

    await openUserMenu(fixture);

    expect(entry()?.querySelector('.navbar__wish-badge')).toBeNull();
  });

  it('has no wishlist for a visitor without an account', async () => {
    const fixture = await open(false);

    expect(fixture.nativeElement.querySelector('.navbar__user')).toBeNull();
    expect(entry()).toBeNull();
  });
});
