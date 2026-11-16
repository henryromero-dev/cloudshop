import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReviewVariant } from '../../../../core/model/review.model';
import { ReviewVariantsComponent } from './review-variants.component';

describe('ReviewVariantsComponent', () => {
  let fixture: ComponentFixture<ReviewVariantsComponent>;

  const show = (variants: ReviewVariant[]) => {
    fixture.componentRef.setInput('variants', variants);
    fixture.detectChanges();
  };
  const chips = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.variant'));

  beforeEach(() => {
    fixture = TestBed.createComponent(ReviewVariantsComponent);
  });

  it('says the color and the size of what was bought, with the swatch of the color', () => {
    show([{ color: 'Negro', colorHex: '#000000', size: 'M' }]);

    expect(chips()).toHaveLength(1);
    expect(chips()[0].textContent?.trim()).toBe('Negro · M');
    expect((chips()[0].querySelector('.variant__swatch') as HTMLElement).style.backgroundColor).not.toBe('');
  });

  it('shows one chip for each variant when the purchase had several', () => {
    show([
      { color: 'Negro', colorHex: '#000000', size: 'S' },
      { color: 'Rosa', colorHex: '#e6177e', size: 'M' },
    ]);

    expect(chips().map((chip) => chip.textContent?.trim())).toEqual(['Negro · S', 'Rosa · M']);
  });

  it('copes with only a color or only a size', () => {
    show([
      { color: 'Negro', colorHex: '#000000', size: null },
      { color: null, colorHex: null, size: 'L' },
    ]);

    expect(chips().map((chip) => chip.textContent?.trim())).toEqual(['Negro', 'L']);
    expect(chips()[1].querySelector('.variant__swatch')).toBeNull();
  });

  it('shows nothing when there is no variant to say', () => {
    show([]);

    expect(chips()).toHaveLength(0);
  });
});
