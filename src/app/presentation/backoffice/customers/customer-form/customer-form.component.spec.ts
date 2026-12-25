import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Customer, CustomerInput } from '../../../../core/model/sales.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { FormScreen, configureFormScreen, typeInto } from '../../backoffice-form.testing';
import { CustomerFormComponent } from './customer-form.component';

const customer = { id: 'c-1', firstName: 'Bea', lastName: 'Buyer', email: 'bea@example.com', phone: '0414', documentId: 'V12345678', address: 'Calle 1', loyaltyPoints: 0 } as Customer;

describe('CustomerFormComponent', () => {
  let screen: FormScreen;
  let stored: Customer | null;
  let getById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  const open = async (id?: string): Promise<ComponentFixture<CustomerFormComponent>> => {
    const fixture = TestBed.createComponent(CustomerFormComponent);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<CustomerFormComponent>) => fixture.nativeElement as HTMLElement;
  const field = (fixture: ComponentFixture<CustomerFormComponent>, name: string) => html(fixture).querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
  const saveButton = (fixture: ComponentFixture<CustomerFormComponent>) => html(fixture).querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (fixture: ComponentFixture<CustomerFormComponent>, name: string, value: string) => {
    typeInto(field(fixture, name), value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    stored = customer;
    getById = vi.fn(() => of(stored));
    save = vi.fn((input: CustomerInput) => {
      stored = { ...customer, ...input, id: input.id ?? 'new-id' } as Customer;
      return of(stored);
    });
    screen = configureFormScreen([{ provide: CustomerRepository, useValue: { getById, save } }]);
  });

  describe('a customer that exists', () => {
    it('shows what is saved, with nothing to save and nothing to lose', async () => {
      const fixture = await open('c-1');

      expect(field(fixture, 'firstName').value).toBe('Bea');
      expect(field(fixture, 'email').value).toBe('bea@example.com');
      expect(saveButton(fixture).disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('can be saved once something changes, and not before, and the change is something to lose until then', async () => {
      const fixture = await open('c-1');

      type(fixture, 'phone', '0424');

      expect(saveButton(fixture).disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('cannot be saved while a field is wrong, and says which', async () => {
      const fixture = await open('c-1');

      type(fixture, 'email', 'not-an-email');
      field(fixture, 'email').dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(saveButton(fixture).disabled).toBe(true);
      expect(html(fixture).textContent).toContain('validation.email');

      type(fixture, 'firstName', '');
      expect(saveButton(fixture).disabled).toBe(true);
    });

    it('is saved with what was typed, and goes back to having nothing to lose', async () => {
      const fixture = await open('c-1');
      type(fixture, 'phone', '0424');

      saveButton(fixture).click();
      await screen.settle();
      fixture.detectChanges();

      expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'c-1', phone: '0424', firstName: 'Bea' }));
      expect(screen.notifications.success).toHaveBeenCalledWith('backoffice.customer.saved');
      expect(screen.unsaved.hasUnsaved()).toBe(false);
      expect(saveButton(fixture).disabled).toBe(true);
      expect(screen.navigate).not.toHaveBeenCalled();
    });

    it('goes back to the list, saying so, when it does not exist', async () => {
      stored = null;
      await open('gone');

      expect(screen.notifications.error).toHaveBeenCalledWith('errors.not_found');
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/customers']);
    });
  });

  describe('a new customer', () => {
    it('cannot be saved empty, and needs the required fields to be', async () => {
      const fixture = await open();

      expect(saveButton(fixture).disabled).toBe(true);
      type(fixture, 'firstName', 'Ada');
      type(fixture, 'lastName', 'Lovelace');
      expect(saveButton(fixture).disabled).toBe(true);

      type(fixture, 'email', 'ada@example.com');
      expect(saveButton(fixture).disabled).toBe(true);

      type(fixture, 'documentId', 'V12345678');
      expect(saveButton(fixture).disabled).toBe(false);
    });

    it('is saved, then opened, with nothing left to lose on the way', async () => {
      const fixture = await open();
      type(fixture, 'firstName', 'Ada');
      type(fixture, 'lastName', 'Lovelace');
      type(fixture, 'email', 'ada@example.com');
      type(fixture, 'documentId', 'V12345678');
      expect(screen.unsaved.hasUnsaved()).toBe(true);

      saveButton(fixture).click();
      await screen.settle();

      expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: undefined, email: 'ada@example.com' }));
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/customer', 'new-id']);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('is not asked about while nothing was typed', async () => {
      await open();
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });
  });
});
