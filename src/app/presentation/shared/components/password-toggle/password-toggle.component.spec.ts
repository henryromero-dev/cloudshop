import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { PasswordToggleComponent } from './password-toggle.component';

@Component({
  standalone: true,
  imports: [PasswordToggleComponent],
  template: `
    <input type="password" #one />
    <cs-password-toggle id="first" [field]="one" />
    <input type="password" #two />
    <cs-password-toggle id="second" [field]="two" />
  `,
})
class Host {}

describe('PasswordToggleComponent', () => {
  let fixture: ComponentFixture<Host>;

  const root = () => fixture.nativeElement as HTMLElement;
  const inputs = () => Array.from(root().querySelectorAll<HTMLInputElement>('input'));
  const eye = (id: string) => root().querySelector<HTMLButtonElement>(`#${id} button`)!;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('starts hidden, offering to show', () => {
    expect(inputs()[0].type).toBe('password');
    expect(eye('first').getAttribute('aria-pressed')).toBe('false');
    expect(eye('first').getAttribute('aria-label')).toBe('password.show');
    expect(eye('first').textContent).toContain('visibility');
    expect(eye('first').textContent).not.toContain('visibility_off');
  });

  it('shows what is typed with a click, and offers to hide it', () => {
    eye('first').click();
    fixture.detectChanges();

    expect(inputs()[0].type).toBe('text');
    expect(eye('first').getAttribute('aria-pressed')).toBe('true');
    expect(eye('first').getAttribute('aria-label')).toBe('password.hide');
    expect(eye('first').textContent).toContain('visibility_off');
  });

  it('hides it again with another click', () => {
    eye('first').click();
    eye('first').click();
    fixture.detectChanges();

    expect(inputs()[0].type).toBe('password');
    expect(eye('first').getAttribute('aria-pressed')).toBe('false');
  });

  it('works field by field: the other one is not touched', () => {
    eye('first').click();
    fixture.detectChanges();

    expect(inputs()[0].type).toBe('text');
    expect(inputs()[1].type).toBe('password');
  });

  it('keeps what was typed, and is not a submit button inside a form', () => {
    inputs()[0].value = 'secret-pass-1';

    eye('first').click();

    expect(inputs()[0].value).toBe('secret-pass-1');
    expect(eye('first').type).toBe('button');
  });

  it('can be put back to dots from outside, e.g. once a form was sent', () => {
    eye('first').click();
    fixture.detectChanges();
    const toggle = fixture.debugElement.children.find((child) => child.nativeElement.id === 'first')!.componentInstance as PasswordToggleComponent;

    toggle.hide();
    fixture.detectChanges();

    expect(inputs()[0].type).toBe('password');
    expect(eye('first').getAttribute('aria-pressed')).toBe('false');
  });
});
