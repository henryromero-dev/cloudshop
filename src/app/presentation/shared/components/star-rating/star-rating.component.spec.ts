import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let fixture: ComponentFixture<StarRatingComponent>;

  const show = (value: number, count: number | null = null) => {
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('count', count);
    fixture.detectChanges();
  };
  const html = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    });
    fixture = TestBed.createComponent(StarRatingComponent);
  });

  it.each([
    [5, '100%'],
    [2.5, '50%'],
    [0, '0%'],
    [7, '100%'],
    [-1, '0%'],
  ])('fills %s stars as %s of the row, never beyond it', (value, fill) => {
    show(value);

    expect((html().querySelector('.stars__track') as HTMLElement).style.getPropertyValue('--fill')).toBe(fill);
  });

  it('says its value to screen readers, not five star characters', () => {
    show(4.26);

    expect(html().querySelector('.stars')?.getAttribute('aria-label')).toBe('reviews.rating_label');
    expect(html().querySelector('.stars__track')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows how many reviews it comes from, only when told', () => {
    show(4, 12);
    expect(html().querySelector('.stars__count')?.textContent).toBe('(12)');

    show(4, 0);
    expect(html().querySelector('.stars__count')?.textContent).toBe('(0)');

    show(4, null);
    expect(html().querySelector('.stars__count')).toBeNull();
  });
});
