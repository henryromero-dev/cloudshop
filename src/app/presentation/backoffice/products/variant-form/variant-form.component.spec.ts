import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Variant } from '../../../../core/model/catalog.model';
import { FormScreen, configureFormScreen, typeInto } from '../../backoffice-form.testing';
import { VariantFormComponent } from './variant-form.component';

const existing = (overrides: Partial<Variant> = {}): Variant => ({
  id: 'v-1',
  name: 'Roja',
  sku: 'TS-1',
  stock: 5,
  price: 20,
  discount: 0,
  tax: 10,
  image: '/api/media/images/2026/11/red.webp',
  isMain: true,
  active: true,
  zIndex: 2,
  color: null,
  size: null,
  gender: null,
  ...overrides,
});

describe('VariantFormComponent', () => {
  let screen: FormScreen;
  let saved: Variant[];
  let cancelled: number;

  const open = (variant: Variant | null = null): ComponentFixture<VariantFormComponent> => {
    const fixture = TestBed.createComponent(VariantFormComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('colors', []);
    fixture.componentRef.setInput('sizes', []);
    fixture.componentRef.setInput('genders', []);
    fixture.componentInstance.saved.subscribe((value) => saved.push(value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<VariantFormComponent>) => fixture.nativeElement as HTMLElement;
  const buttons = (fixture: ComponentFixture<VariantFormComponent>) => Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.variant-form__actions button'));
  const saveButton = (fixture: ComponentFixture<VariantFormComponent>) => buttons(fixture).find((button) => button.textContent?.includes('backoffice.variant.save'))!;
  const type = (fixture: ComponentFixture<VariantFormComponent>, field: string, value: string) => {
    typeInto(html(fixture).querySelector<HTMLInputElement>(`input[formControlName="${field}"]`)!, value);
    fixture.detectChanges();
  };
  const fillRequired = (fixture: ComponentFixture<VariantFormComponent>) => {
    type(fixture, 'name', 'Azul');
    type(fixture, 'sku', 'TS-2');
  };

  beforeEach(() => {
    screen = configureFormScreen();
    saved = [];
    cancelled = 0;
  });

  describe('a new variant', () => {
    it('cannot be saved empty, and nothing is lost by leaving it', () => {
      const fixture = open();

      expect(saveButton(fixture).disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('needs a picture while it is active, and says so as soon as it is, not when Save is pressed', () => {
      const fixture = open();
      fillRequired(fixture);

      expect(saveButton(fixture).disabled).toBe(true);
      expect(html(fixture).querySelector('[role="alert"]')?.textContent).toContain('backoffice.variant.image_required');

      fixture.componentInstance.setImage('/api/media/images/2026/11/blue.webp');
      fixture.detectChanges();

      expect(html(fixture).querySelector('[role="alert"]')).toBeNull();
      expect(saveButton(fixture).disabled).toBe(false);
    });

    it('needs no picture while it is not active', () => {
      const fixture = open();
      fillRequired(fixture);

      fixture.componentInstance.form.controls.active.setValue(false);
      fixture.detectChanges();

      expect(html(fixture).querySelector('[role="alert"]')).toBeNull();
      expect(saveButton(fixture).disabled).toBe(false);
    });

    it('cannot be saved with a code the API would refuse', () => {
      const fixture = open();
      fixture.componentInstance.form.controls.active.setValue(false);
      type(fixture, 'name', 'Azul');

      type(fixture, 'sku', 'has spaces!');

      expect(saveButton(fixture).disabled).toBe(true);
    });

    it('is something to lose once something is typed', () => {
      const fixture = open();
      type(fixture, 'name', 'Azul');

      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('is handed over as typed, with the picture', () => {
      const fixture = open();
      fillRequired(fixture);
      fixture.componentInstance.setImage('/api/media/images/2026/11/blue.webp');
      fixture.detectChanges();

      saveButton(fixture).click();

      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ id: '', name: 'Azul', sku: 'TS-2', image: '/api/media/images/2026/11/blue.webp', active: true });
    });
  });

  describe('a variant that exists', () => {
    it('shows what it has, with nothing to save and nothing to lose', () => {
      const fixture = open(existing());

      expect(html(fixture).querySelector<HTMLInputElement>('input[formControlName="name"]')?.value).toBe('Roja');
      expect(saveButton(fixture).disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('can be saved once something changes, which is something to lose until then', () => {
      const fixture = open(existing());

      type(fixture, 'name', 'Roja oscura');

      expect(saveButton(fixture).disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('counts a new picture as a change', () => {
      const fixture = open(existing());

      fixture.componentInstance.setImage('/api/media/images/2026/11/other.webp');
      fixture.detectChanges();

      expect(saveButton(fixture).disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('is handed over with what it already was: its identity, its place and whether it is the main one', () => {
      const fixture = open(existing());
      type(fixture, 'name', 'Roja oscura');

      saveButton(fixture).click();

      expect(saved[0]).toMatchObject({ id: 'v-1', name: 'Roja oscura', isMain: true, zIndex: 2 });
    });

    it('can be given up, without asking the parent for anything', () => {
      const fixture = open(existing());

      buttons(fixture).find((button) => button.textContent?.includes('common.cancel'))!.click();

      expect(cancelled).toBe(1);
      expect(saved).toEqual([]);
    });
  });
});
