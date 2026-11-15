import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderStatus } from '../../../../core/model/sales.model';
import { OrderEditor } from './order-editor';
import { OrderScreen, configureOrderScreen, item, option, orderWith } from './order-form.testing';
import { OrderItemsEditorComponent } from './order-items-editor.component';

describe('OrderItemsEditorComponent', () => {
  let screen: OrderScreen;
  let editor: OrderEditor;

  const open = async (order: Order | null = orderWith(), id: string | null = 'o-1'): Promise<ComponentFixture<OrderItemsEditorComponent>> => {
    screen.server.order = order;
    editor = TestBed.inject(OrderEditor);
    editor.id.set(id ?? undefined);
    await screen.settle();
    const fixture = TestBed.createComponent(OrderItemsEditorComponent);
    fixture.detectChanges();
    return fixture;
  };
  const edit = (fixture: ComponentFixture<OrderItemsEditorComponent>) => {
    editor.startEditing();
    fixture.detectChanges();
  };
  const html = (fixture: ComponentFixture<OrderItemsEditorComponent>) => fixture.nativeElement as HTMLElement;
  const inputs = (fixture: ComponentFixture<OrderItemsEditorComponent>) => Array.from(html(fixture).querySelectorAll<HTMLInputElement>('tbody input'));
  const typeInto = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('change'));
  };

  beforeEach(() => {
    screen = configureOrderScreen();
  });

  describe('showing the lines', () => {
    it('lists what the order has, and each line’s total', async () => {
      const fixture = await open(orderWith({ items: [item(), item({ variantId: 'v-2', name: 'Gorra', sku: 'CAP-1', quantity: 1, price: 10, tax: 0, total: 10 })] }));

      const rows = Array.from(html(fixture).querySelectorAll('tbody tr'));
      expect(rows).toHaveLength(2);
      expect(rows[0].textContent).toContain('Camiseta');
      expect(rows[0].textContent).toContain('TS-1');
      expect(rows[1].textContent).toContain('Gorra');
    });

    it('says when there is nothing in it', async () => {
      const fixture = await open(orderWith({ items: [] }));
      expect(html(fixture).textContent).toContain('backoffice.order.empty_cart');
    });

    it('can only be looked at until the order is edited', async () => {
      const fixture = await open();

      expect(inputs(fixture).every((input) => input.disabled)).toBe(true);
      expect(html(fixture).querySelector('.order-items__picker')).toBeNull();
      expect(html(fixture).querySelector<HTMLButtonElement>('tbody button')?.disabled).toBe(true);
    });

    it('does not look products up while there is nowhere to add them', async () => {
      await open();
      expect(screen.listAllVariants).not.toHaveBeenCalled();
    });

    it('gives the numeric columns a set width and the product what is left, with narrow fields that fit them', async () => {
      const fixture = await open();

      const heads = Array.from(html(fixture).querySelectorAll('thead th'));
      expect(heads[0].classList.contains('order-items__col-product')).toBe(true);
      expect(heads.slice(2, 5).every((head) => head.classList.contains('order-items__col-number'))).toBe(true);
      expect(html(fixture).querySelectorAll('.compact-field--narrow')).toHaveLength(3);
    });
  });

  describe('editing a pending order', () => {
    it('opens the lines and the product search', async () => {
      const fixture = await open();
      edit(fixture);

      expect(inputs(fixture).every((input) => !input.disabled)).toBe(true);
      expect(html(fixture).querySelector('.order-items__picker')).not.toBeNull();
      expect(screen.listAllVariants).toHaveBeenCalled();
    });

    it('updates the line, and what the order adds up to, as a value is typed', async () => {
      const fixture = await open();
      edit(fixture);
      const [, , quantity] = inputs(fixture);

      typeInto(quantity, '5');
      fixture.detectChanges();

      expect(editor.items()[0].quantity).toBe(5);
      expect(editor.grandTotal()).toBe(110);
      expect(html(fixture).querySelector('tbody')?.textContent).toContain('110');
    });

    it('marks a value the API would refuse, and says what is accepted', async () => {
      const fixture = await open();
      edit(fixture);
      const [discount, , quantity] = inputs(fixture);

      typeInto(quantity, '0');
      typeInto(discount, '150');
      fixture.detectChanges();

      expect(quantity.getAttribute('aria-invalid')).toBe('true');
      expect(discount.getAttribute('aria-invalid')).toBe('true');
      expect(html(fixture).querySelectorAll('.order-items__field--invalid')).toHaveLength(2);
      expect(html(fixture).querySelector('[role="alert"]')?.textContent).toContain('backoffice.order.items_invalid');

      typeInto(quantity, '3');
      typeInto(discount, '10');
      fixture.detectChanges();
      expect(html(fixture).querySelector('.order-items__field--invalid')).toBeNull();
      expect(html(fixture).querySelector('.order-items__notice--error')).toBeNull();
    });

    it('takes a line off', async () => {
      const fixture = await open();
      edit(fixture);

      html(fixture).querySelector<HTMLButtonElement>('tbody button')!.click();
      fixture.detectChanges();

      expect(editor.items()).toEqual([]);
      expect(html(fixture).textContent).toContain('backoffice.order.empty_cart');
    });

    it('adds the product that was picked, and clears the search', async () => {
      const fixture = await open();
      edit(fixture);
      fixture.componentInstance.variantSearch.setValue(option());
      fixture.detectChanges();

      html(fixture).querySelector<HTMLButtonElement>('.order-items__picker-button')!.click();
      fixture.detectChanges();

      expect(editor.items().map((line) => line.variantId)).toEqual(['v-1', 'v-2']);
      expect(fixture.componentInstance.variantSearch.value).toBe('');
      expect(html(fixture).querySelectorAll('tbody tr')).toHaveLength(2);
    });

    it('does not add anything until a product is picked', async () => {
      const fixture = await open();
      edit(fixture);

      expect(html(fixture).querySelector<HTMLButtonElement>('.order-items__picker-button')?.disabled).toBe(true);
    });

    it('warns about lines of a product that was removed', async () => {
      const fixture = await open(orderWith({ items: [item({ variantId: '' })] }));
      edit(fixture);

      expect(html(fixture).textContent).toContain('backoffice.order.retired_items_hint');
    });
  });

  describe('an order that has moved on', () => {
    it.each([OrderStatus.Paid, OrderStatus.Shipped])('keeps the lines closed once it is %s, and tells why while editing', async (status) => {
      const fixture = await open(orderWith({ status }));
      edit(fixture);

      expect(inputs(fixture).every((input) => input.disabled)).toBe(true);
      expect(html(fixture).querySelector('.order-items__picker')).toBeNull();
      expect(html(fixture).querySelector('.order-items__notice')?.textContent).toContain('backoffice.order.items_locked');
      expect(html(fixture).querySelector<HTMLButtonElement>('tbody button')?.disabled).toBe(true);
    });

    it('does not explain a lock nobody is bumping into: only while editing', async () => {
      const fixture = await open(orderWith({ status: OrderStatus.Paid }));
      expect(html(fixture).querySelector('.order-items__notice')).toBeNull();
    });
  });

  describe('a new order', () => {
    it('starts with the search open and no lines', async () => {
      const fixture = await open(null, null);

      expect(html(fixture).querySelector('.order-items__picker')).not.toBeNull();
      expect(html(fixture).textContent).toContain('backoffice.order.empty_cart');
    });
  });
});
