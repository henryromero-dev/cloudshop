import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PagoMovilAccount } from '../../../core/model/settings.model';
import { SettingsRepository } from '../../../core/ports/settings.repository';
import { FormScreen, configureFormScreen, typeInto } from '../backoffice-form.testing';
import { PagoMovilSettingsComponent } from './pago-movil-settings.component';

describe('PagoMovilSettingsComponent', () => {
  let screen: FormScreen;
  let stored: PagoMovilAccount;
  let save: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<PagoMovilSettingsComponent>> => {
    const fixture = TestBed.createComponent(PagoMovilSettingsComponent);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<PagoMovilSettingsComponent>) => fixture.nativeElement as HTMLElement;
  const field = (fixture: ComponentFixture<PagoMovilSettingsComponent>, name: string) => html(fixture).querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
  const saveButton = (fixture: ComponentFixture<PagoMovilSettingsComponent>) => html(fixture).querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (fixture: ComponentFixture<PagoMovilSettingsComponent>, name: string, value: string) => {
    typeInto(field(fixture, name), value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    stored = { bankCode: '0105', phone: '04141234567', document: 'V12345678' };
    save = vi.fn((account: PagoMovilAccount) => {
      stored = account;
      return of(stored);
    });
    screen = configureFormScreen([{ provide: SettingsRepository, useValue: { getPagoMovil: () => of(stored), savePagoMovil: save } }]);
  });

  it('shows the account that is saved, whether it is offered, and nothing to save', async () => {
    const fixture = await open();

    expect(field(fixture, 'phone').value).toBe('04141234567');
    expect(html(fixture).textContent).toContain('backoffice.settings.pago_movil_active');
    expect(saveButton(fixture).disabled).toBe(true);
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('says whether the method is offered with the same hint style as the rest of the back office, not a typographic class of its own', async () => {
    const fixture = await open();

    const status = html(fixture).querySelector('[role="status"]')!;
    expect(status.classList.contains('hint')).toBe(true);
    expect(status.classList.contains('mat-body-small')).toBe(false);
    expect(html(fixture).querySelectorAll('.hint')).toHaveLength(2);
  });

  it('gives the panel a title, with the explanation under it as a hint, apart from the fields it is about', async () => {
    const fixture = await open();

    expect(html(fixture).querySelector('.panel__header')?.textContent).toContain('backoffice.settings.pago_movil_account');
    const hints = Array.from(html(fixture).querySelectorAll('.hint'));
    expect(hints.every((hint) => hint.closest('.form-grid') === null)).toBe(true);
    expect(hints[0].classList.contains('pago-movil__intro')).toBe(true);
    expect(hints[0].textContent).toContain('backoffice.settings.pago_movil_hint');
  });

  it('can be saved once a field changes, which is something to lose until then', async () => {
    const fixture = await open();

    type(fixture, 'phone', '04241112233');

    expect(saveButton(fixture).disabled).toBe(false);
    expect(screen.unsaved.hasUnsaved()).toBe(true);
  });

  it.each([
    ['phone', '12345'],
    ['document', 'not-an-id'],
  ])('cannot be saved with a %s that the API would refuse', async (name, value) => {
    const fixture = await open();

    type(fixture, name, value);

    expect(saveButton(fixture).disabled).toBe(true);
  });

  it('is saved, and goes back to having nothing to lose', async () => {
    const fixture = await open();
    type(fixture, 'phone', '04241112233');

    saveButton(fixture).click();
    await screen.settle();
    fixture.detectChanges();

    expect(save).toHaveBeenCalledWith({ bankCode: '0105', phone: '04241112233', document: 'V12345678' });
    expect(screen.notifications.success).toHaveBeenCalledWith('backoffice.settings.saved');
    expect(screen.unsaved.hasUnsaved()).toBe(false);
  });

  it('turns the method off when a field is cleared, which is saved as not set', async () => {
    const fixture = await open();
    type(fixture, 'document', '');

    saveButton(fixture).click();
    await screen.settle();

    expect(save).toHaveBeenCalledWith({ bankCode: '0105', phone: '04141234567', document: null });
  });
});
