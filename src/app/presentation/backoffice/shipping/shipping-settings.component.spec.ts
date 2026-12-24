import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShippingPolicy } from '../../../core/model/settings.model';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { FormScreen, configureFormScreen, typeInto } from '../backoffice-form.testing';
import { ShippingSettingsComponent } from './shipping-settings.component';

describe('ShippingSettingsComponent', () => {
  let screen: FormScreen;
  let stored: ShippingPolicy;
  let save: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<ShippingSettingsComponent>> => {
    const fixture = TestBed.createComponent(ShippingSettingsComponent);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<ShippingSettingsComponent>) => fixture.nativeElement as HTMLElement;
  const fields = (fixture: ComponentFixture<ShippingSettingsComponent>, name: string) =>
    Array.from(html(fixture).querySelectorAll<HTMLInputElement>(`input[formControlName="${name}"]`));
  const saveButton = (fixture: ComponentFixture<ShippingSettingsComponent>) => html(fixture).querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (fixture: ComponentFixture<ShippingSettingsComponent>, field: HTMLInputElement, value: string) => {
    typeInto(field, value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    stored = {
      rates: [
        { upToKg: 1, cost: 4 },
        { upToKg: 2, cost: 8 },
      ],
      overCost: 40,
      freeFromEnabled: true,
      freeFrom: 75,
    };
    save = vi.fn((policy: ShippingPolicy) => {
      stored = policy;
      return of(stored);
    });
    screen = configureFormScreen([{ provide: SettingsRepository, useValue: { getShipping: () => of(stored), saveShipping: save } }]);
  });

  it('shows the saved rates, with nothing to save', async () => {
    const fixture = await open();

    expect(fields(fixture, 'upToKg').map((field) => field.value)).toEqual(['1', '2']);
    expect(fields(fixture, 'overCost')[0].value).toBe('40');
    expect(saveButton(fixture).disabled).toBe(true);
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('saves an added row in its place by weight', async () => {
    const fixture = await open();

    fixture.componentInstance.addRate();
    fixture.detectChanges();
    expect(saveButton(fixture).disabled).toBe(true);
    type(fixture, fields(fixture, 'upToKg')[2], '0.5');
    type(fixture, fields(fixture, 'cost')[2], '3');
    saveButton(fixture).click();
    await screen.settle();

    expect(save.mock.calls[0][0].rates.map((rate: { upToKg: number }) => rate.upToKg)).toEqual([0.5, 1, 2]);
  });

  it('can remove a row, which is a change to save', async () => {
    const fixture = await open();

    fixture.componentInstance.removeRate(1);
    fixture.detectChanges();

    expect(saveButton(fixture).disabled).toBe(false);
    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });

  it('does not let a weight be repeated', async () => {
    const fixture = await open();

    type(fixture, fields(fixture, 'upToKg')[1], '1');

    expect(saveButton(fixture).disabled).toBe(true);
    expect(html(fixture).textContent).toContain('backoffice.settings.shipping_repeated');
  });

  it('warns, without blocking, when a heavier parcel pays less', async () => {
    const fixture = await open();

    type(fixture, fields(fixture, 'cost')[1], '2');

    expect(html(fixture).textContent).toContain('backoffice.settings.shipping_cheaper_warning');
    expect(saveButton(fixture).disabled).toBe(false);
  });

  it('keeps the minimum purchase while free shipping is switched off', async () => {
    const fixture = await open();

    fixture.componentInstance.form.controls.freeFromEnabled.setValue(false);
    fixture.componentInstance.form.markAsDirty();
    fixture.detectChanges();
    expect(fields(fixture, 'freeFrom')[0].disabled).toBe(true);
    saveButton(fixture).click();
    await screen.settle();

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ freeFromEnabled: false, freeFrom: 75 }));
  });
});
