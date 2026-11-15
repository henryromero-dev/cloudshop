import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '../../../core/model/settings.model';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { FormScreen, configureFormScreen, typeInto } from '../backoffice-form.testing';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  let screen: FormScreen;
  let stored: Settings;
  let save: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<SettingsComponent>> => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<SettingsComponent>) => fixture.nativeElement as HTMLElement;
  const email = (fixture: ComponentFixture<SettingsComponent>) => html(fixture).querySelector<HTMLInputElement>('input[formControlName="orderNotificationEmail"]')!;
  const saveButton = (fixture: ComponentFixture<SettingsComponent>) => html(fixture).querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (fixture: ComponentFixture<SettingsComponent>, value: string) => {
    typeInto(email(fixture), value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    stored = { orderNotificationEmail: 'owner@example.com' };
    save = vi.fn((settings: Settings) => {
      stored = settings;
      return of(stored);
    });
    screen = configureFormScreen([{ provide: SettingsRepository, useValue: { get: () => of(stored), save } }]);
  });

  it('shows what is saved, with nothing to save and nothing to lose', async () => {
    const fixture = await open();

    expect(email(fixture).value).toBe('owner@example.com');
    expect(saveButton(fixture).disabled).toBe(true);
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('can be saved once the address changes, which is something to lose until then', async () => {
    const fixture = await open();

    type(fixture, 'other@example.com');

    expect(saveButton(fixture).disabled).toBe(false);
    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });

  it('cannot be saved with an address that is not one', async () => {
    const fixture = await open();

    type(fixture, 'not-an-email');

    expect(saveButton(fixture).disabled).toBe(true);
  });

  it('is saved with the address, and goes back to having nothing to lose', async () => {
    const fixture = await open();
    type(fixture, '  other@example.com  ');

    saveButton(fixture).click();
    await screen.settle();
    fixture.detectChanges();

    expect(save).toHaveBeenCalledWith({ orderNotificationEmail: 'other@example.com' });
    expect(screen.notifications.success).toHaveBeenCalledWith('backoffice.settings.saved');
    expect(screen.unsaved.hasUnsaved()).toBe(false);
    expect(saveButton(fixture).disabled).toBe(true);
  });

  it('takes several addresses separated by commas', async () => {
    const fixture = await open();
    type(fixture, 'owner@example.com, partner@example.com');

    expect(saveButton(fixture).disabled).toBe(false);
    saveButton(fixture).click();
    await screen.settle();

    expect(save).toHaveBeenCalledWith({ orderNotificationEmail: 'owner@example.com, partner@example.com' });
  });

  it.each(['owner@example.com, nope', Array.from({ length: 11 }, (_, i) => `a${i}@example.com`).join(',')])(
    'cannot be saved when one of the addresses is not valid or there are too many (%s)',
    async (value) => {
      const fixture = await open();
      type(fixture, value);

      expect(saveButton(fixture).disabled).toBe(true);
    },
  );

  it('turns the notices off when the address is cleared', async () => {
    const fixture = await open();
    type(fixture, '');

    saveButton(fixture).click();
    await screen.settle();

    expect(save).toHaveBeenCalledWith({ orderNotificationEmail: null });
  });
});
