import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShopPagerComponent } from './shop-pager.component';

describe('ShopPagerComponent', () => {
  const render = async (page: number, total: number) => {
    const fixture = TestBed.createComponent(ShopPagerComponent);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pageSize', 12);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  const href = (element: HTMLElement, selector: string) =>
    element.querySelector(selector)?.getAttribute('href');

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([])],
    });
  });

  it('is hidden when everything fits on one page', async () => {
    expect((await render(1, 12)).querySelector('nav')).toBeNull();
  });

  it('links to the neighbouring pages', async () => {
    const element = await render(2, 36);

    // The first page has no `page` parameter.
    expect(href(element, '.pager__previous')).toBe('/');
    expect(href(element, '.pager__next')).toBe('/?page=3');
  });

  it('offers no way past either end', async () => {
    const first = await render(1, 24);
    expect(first.querySelector('.pager__previous')).toBeNull();

    const last = await render(2, 24);
    expect(last.querySelector('.pager__next')).toBeNull();
  });
});
