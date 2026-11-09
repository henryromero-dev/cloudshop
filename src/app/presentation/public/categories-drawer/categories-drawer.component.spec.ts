import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/model/catalog.model';
import { CategoriesDrawerComponent } from './categories-drawer.component';

const category = (id: string, name: string, image: string | null = null) =>
  ({ id, name, image }) as Category;

describe('CategoriesDrawerComponent', () => {
  const categories = signal<Category[] | undefined>(undefined);

  const open = async () => {
    const fixture = TestBed.createComponent(CategoriesDrawerComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    categories.set(undefined);
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: MAT_DIALOG_DATA, useValue: { categories } },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    });
  });

  it('says it is loading until the list arrives', async () => {
    const fixture = await open();
    expect(fixture.nativeElement.textContent).toContain('public.navbar.categories_loading');
  });

  it('links every category to the shop filtered by it, with its picture or its initial', async () => {
    categories.set([category('1', 'Accesorios', '/img/a.webp'), category('2', 'Jeans')]);
    const fixture = await open();
    const links = Array.from<HTMLAnchorElement>(
      fixture.nativeElement.querySelectorAll('.categories-drawer__item'),
    );

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/shop?categoryId=1',
      '/shop?categoryId=2',
    ]);
    expect(links[0].querySelector('img')?.getAttribute('src')).toBe('/img/a.webp');
    expect(links[1].querySelector('.categories-drawer__thumb--initial')?.textContent?.trim()).toBe(
      'J',
    );
  });

  it('offers a link to every product at the bottom', async () => {
    categories.set([category('1', 'Jeans')]);
    const fixture = await open();

    expect(
      fixture.nativeElement.querySelector('.categories-drawer__footer a')?.getAttribute('href'),
    ).toBe('/shop');
  });

  it('says so when there are no categories', async () => {
    categories.set([]);
    const fixture = await open();

    expect(fixture.nativeElement.querySelectorAll('.categories-drawer__item')).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain('public.navbar.categories_empty');
  });
});
