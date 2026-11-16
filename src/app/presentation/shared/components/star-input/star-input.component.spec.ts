import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { StarInputComponent } from './star-input.component';

describe('StarInputComponent', () => {
  let fixture: ComponentFixture<StarInputComponent>;

  const html = () => fixture.nativeElement as HTMLElement;
  const radios = () => Array.from(html().querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  const lit = () => Array.from(html().querySelectorAll('.star-input__star')).map((star) => star.classList.contains('star-input__star--on'));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    });
    fixture = TestBed.createComponent(StarInputComponent);
    fixture.detectChanges();
  });

  it('offers one to five stars as a group of radio buttons that belong together', () => {
    expect(radios().map((radio) => radio.value)).toEqual(['1', '2', '3', '4', '5']);
    expect(new Set(radios().map((radio) => radio.name)).size).toBe(1);
  });

  it('starts with nothing chosen', () => {
    expect(radios().some((radio) => radio.checked)).toBe(false);
    expect(lit()).toEqual([false, false, false, false, false]);
  });

  it('fills the stars up to the one chosen, and tells whoever listens', () => {
    const chosen: number[] = [];
    fixture.componentInstance.value.subscribe((value) => chosen.push(value));

    radios()[3].click();
    fixture.detectChanges();

    expect(chosen).toEqual([4]);
    expect(fixture.componentInstance.value()).toBe(4);
    expect(lit()).toEqual([true, true, true, true, false]);
    expect(radios()[3].checked).toBe(true);
  });

  it('shows the chosen rating from outside too', () => {
    fixture.componentRef.setInput('value', 2);
    fixture.detectChanges();

    expect(lit()).toEqual([true, true, false, false, false]);
  });

  it('has its own name for each group on the page', () => {
    const other = TestBed.createComponent(StarInputComponent);
    other.detectChanges();

    expect(fixture.componentInstance.name).not.toBe(other.componentInstance.name);
  });
});
