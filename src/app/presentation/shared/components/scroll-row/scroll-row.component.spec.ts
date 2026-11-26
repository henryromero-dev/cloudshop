import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScrollRowComponent } from './scroll-row.component';

describe('ScrollRowComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    });
  });

  /** jsdom does no layout, so the sizes of the row are given by hand. */
  const open = async (sizes: { clientWidth: number; scrollWidth: number; scrollLeft?: number }) => {
    const fixture = TestBed.createComponent(ScrollRowComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const track = root.querySelector('.scroll-row__track') as HTMLElement;
    const scrollTo = (value: number) => Object.defineProperty(track, 'scrollLeft', { configurable: true, value });
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: sizes.clientWidth });
    Object.defineProperty(track, 'scrollWidth', { configurable: true, value: sizes.scrollWidth });
    scrollTo(sizes.scrollLeft ?? 0);
    const scrolled = async () => {
      track.dispatchEvent(new Event('scroll'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await scrolled();
    const arrow = (side: 'back' | 'forward') => root.querySelector(`.scroll-row__arrow--${side}`) as HTMLButtonElement | null;
    return { track, arrow, scrollTo, scrolled };
  };

  it('shows no arrow when everything fits', async () => {
    const { arrow } = await open({ clientWidth: 600, scrollWidth: 600 });

    expect(arrow('back')).toBeNull();
    expect(arrow('forward')).toBeNull();
  });

  it('shows only the arrows that lead somewhere', async () => {
    const row = await open({ clientWidth: 600, scrollWidth: 1500 });
    expect(row.arrow('back')).toBeNull();
    expect(row.arrow('forward')).not.toBeNull();

    row.scrollTo(300);
    await row.scrolled();
    expect(row.arrow('back')).not.toBeNull();
    expect(row.arrow('forward')).not.toBeNull();

    // A fraction of a pixel short of the end is the end.
    row.scrollTo(899.5);
    await row.scrolled();
    expect(row.arrow('back')).not.toBeNull();
    expect(row.arrow('forward')).toBeNull();
  });

  it('moves most of the visible width on each press', async () => {
    const row = await open({ clientWidth: 600, scrollWidth: 1500, scrollLeft: 300 });
    const scrollBy = vi.fn();
    row.track.scrollBy = scrollBy;

    row.arrow('forward')?.click();
    row.arrow('back')?.click();

    expect(scrollBy.mock.calls).toEqual([[{ left: 480, behavior: 'smooth' }], [{ left: -480, behavior: 'smooth' }]]);
  });
});
