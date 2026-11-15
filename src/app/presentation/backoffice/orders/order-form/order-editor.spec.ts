import { TestBed } from '@angular/core/testing';
import { Observable, throwError } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderStatus } from '../../../../core/model/sales.model';
import { OrderEditor } from './order-editor';
import { OrderScreen, configureOrderScreen, item, option, orderWith } from './order-form.testing';

describe('OrderEditor', () => {
  let screen: OrderScreen;
  let save: OrderScreen['save'];
  let getById: OrderScreen['getById'];
  let navigate: OrderScreen['navigate'];
  let notifications: OrderScreen['notifications'];

  const settle = () => screen.settle();
  const sentOrder = () => screen.sent();
  const editorFor = async (id?: string): Promise<OrderEditor> => {
    const editor = TestBed.inject(OrderEditor);
    editor.id.set(id);
    await settle();
    return editor;
  };

  beforeEach(() => {
    screen = configureOrderScreen();
    ({ save, getById, navigate, notifications } = screen);
  });

  describe('an existing order', () => {
    it('shows the order, with a draft that starts as the order is and nothing to save', async () => {
      const editor = await editorFor('o-1');

      expect(editor.isNew()).toBe(false);
      expect(editor.isEditing()).toBe(false);
      expect(editor.customerId()).toBe('c-1');
      expect(editor.items()).toHaveLength(1);
      expect(editor.dirty()).toBe(false);
      expect(editor.canSave()).toBe(false);
      expect(getById).toHaveBeenCalledWith('o-1');
    });

    it('notices what was edited, and that it is back to how it was', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();
      expect(editor.canSave()).toBe(false);

      editor.setItemField(0, 'quantity', 3);
      expect(editor.dirty()).toBe(true);
      expect(editor.canSave()).toBe(true);
      expect(editor.rows()[0].total).toBe(66);

      editor.setItemField(0, 'quantity', 2);
      expect(editor.dirty()).toBe(false);
      expect(editor.canSave()).toBe(false);

      editor.customerId.set('c-2');
      expect(editor.dirty()).toBe(true);
    });

    it('saves with the status it has, then stops editing and loads what the server kept', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();
      editor.setItemField(0, 'quantity', 3);

      editor.save();
      await settle();

      expect(sentOrder()).toMatchObject({ id: 'o-1', customerId: 'c-1', status: OrderStatus.Pending, total: 66 });
      expect(sentOrder().items[0].quantity).toBe(3);
      expect(notifications.success).toHaveBeenCalledWith('backoffice.order.saved');
      expect(editor.isEditing()).toBe(false);
      expect(getById).toHaveBeenCalledTimes(2);
      expect(editor.items()[0].quantity).toBe(3);
    });

    it('drops what was edited when asked to', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();
      editor.setItemField(0, 'quantity', 9);
      editor.customerId.set('c-2');

      editor.cancelEditing();

      expect(editor.isEditing()).toBe(false);
      expect(editor.items()[0].quantity).toBe(2);
      expect(editor.customerId()).toBe('c-1');
      expect(editor.dirty()).toBe(false);
    });

    it('keeps editing, and what was typed, when saving fails', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();
      editor.setItemField(0, 'quantity', 3);
      save.mockReturnValueOnce(throwError(() => new Error('boom')));

      editor.save();
      await settle();

      expect(editor.isSaving()).toBe(false);
      expect(editor.isEditing()).toBe(true);
      expect(editor.items()[0].quantity).toBe(3);
    });

    it('goes back to the list, saying so, when the order does not exist', async () => {
      screen.server.order = null;
      await editorFor('gone');

      expect(notifications.error).toHaveBeenCalledWith('errors.not_found');
      expect(navigate).toHaveBeenCalledWith(['/backoffice/orders']);
    });
  });

  describe('the articles', () => {
    it('add a line from a variant, once', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();

      editor.addItem(option());
      editor.addItem(option());

      expect(editor.items().map((line) => line.variantId)).toEqual(['v-1', 'v-2']);
      expect(editor.items()[1]).toMatchObject({ quantity: 1, price: 10, discount: 5, tax: 0, total: 9.5 });
      expect(editor.unitCount()).toBe(3);
    });

    it('keep what was typed and flag it, instead of quietly correcting it, and block saving until it is fixed', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();

      editor.setItemField(0, 'quantity', 0);
      editor.setItemField(0, 'discount', 150);

      expect(editor.items()[0]).toMatchObject({ quantity: 0, discount: 150 });
      expect(editor.rows()[0].issues).toEqual({ quantity: true, discount: true, tax: false });
      expect(editor.hasIssues()).toBe(true);
      expect(editor.canSave()).toBe(false);

      editor.setItemField(0, 'quantity', 4);
      editor.setItemField(0, 'discount', 10);
      expect(editor.hasIssues()).toBe(false);
      expect(editor.canSave()).toBe(true);
    });

    it('count an empty or invalid field as zero, which is then flagged', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();

      editor.setItemField(0, 'quantity', Number.NaN);

      expect(editor.items()[0].quantity).toBe(0);
      expect(editor.rows()[0].issues.quantity).toBe(true);
    });

    it('can be removed, but an order with no articles cannot be saved', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();

      editor.removeItem(0);

      expect(editor.items()).toEqual([]);
      expect(editor.canSave()).toBe(false);
    });

    it.each([OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Cancelled])(
      'are locked once the order is %s, since the API only lets a pending order change them',
      async (status) => {
        screen.server.order = orderWith({ status });
        const editor = await editorFor('o-1');
        editor.startEditing();

        editor.addItem(option());
        editor.setItemField(0, 'quantity', 9);
        editor.removeItem(0);

        expect(editor.itemsLocked()).toBe(true);
        expect(editor.items()).toEqual([item()]);
      },
    );

    it('are open while the order is pending', async () => {
      const editor = await editorFor('o-1');
      expect(editor.itemsLocked()).toBe(false);
    });

    it('with a line of a product that was removed cannot be saved', async () => {
      screen.server.order = orderWith({ items: [item({ variantId: '' })] });
      const editor = await editorFor('o-1');
      editor.startEditing();
      editor.setItemField(0, 'quantity', 3);

      expect(editor.hasRetiredItems()).toBe(true);
      expect(editor.canSave()).toBe(false);
    });
  });

  describe('a new order', () => {
    it('starts in edit mode with nothing to save, and needs a customer and an article', async () => {
      const editor = await editorFor(undefined);

      expect(editor.isNew()).toBe(true);
      expect(editor.isEditing()).toBe(true);
      expect(editor.canSave()).toBe(false);
      expect(editor.dirty()).toBe(false);

      editor.addItem(option());
      expect(editor.dirty()).toBe(true);
      expect(editor.canSave()).toBe(false);

      editor.customerId.set('c-2');
      expect(editor.canSave()).toBe(true);
    });

    it('is saved with the status chosen, and then opened, with nothing left to lose', async () => {
      const editor = await editorFor(undefined);
      editor.initialStatus.set(OrderStatus.Paid);
      editor.addItem(option());
      editor.customerId.set('c-2');

      editor.save();
      await settle();

      expect(sentOrder()).toMatchObject({ id: undefined, customerId: 'c-2', status: OrderStatus.Paid });
      expect(navigate).toHaveBeenCalledWith(['/backoffice/order', 'new-id']);
      expect(editor.dirty()).toBe(false);
    });

    it('is left, on purpose, without being taken for lost work', async () => {
      const editor = await editorFor(undefined);
      editor.addItem(option());
      expect(editor.dirty()).toBe(true);

      editor.cancelEditing();

      expect(navigate).toHaveBeenCalledWith(['/backoffice/orders']);
      expect(editor.dirty()).toBe(false);
    });
  });

  describe('changing the status', () => {
    it('saves the order as it is, with another status, and shows the result', async () => {
      const editor = await editorFor('o-1');
      expect(editor.nextStatuses()).toEqual([OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered, OrderStatus.Cancelled]);

      editor.changeStatus(OrderStatus.Paid);
      await settle();

      expect(sentOrder()).toMatchObject({ id: 'o-1', customerId: 'c-1', status: OrderStatus.Paid });
      expect(sentOrder().items).toEqual([item()]);
      expect(notifications.success).toHaveBeenCalledWith('backoffice.order.status_changed');
      expect(editor.current()?.status).toBe(OrderStatus.Paid);
      expect(editor.isChangingStatus()).toBe(false);
      expect(editor.itemsLocked()).toBe(true);
    });

    it('waits while the order is being edited, since what is on screen is not what is saved', async () => {
      const editor = await editorFor('o-1');
      editor.startEditing();
      editor.setItemField(0, 'quantity', 5);

      expect(editor.canChangeStatus()).toBe(false);
      editor.changeStatus(OrderStatus.Paid);

      expect(save).not.toHaveBeenCalled();
    });

    it.each([
      [OrderStatus.Paid, OrderStatus.Pending],
      [OrderStatus.Shipped, OrderStatus.Paid],
      [OrderStatus.Delivered, OrderStatus.Cancelled],
      [OrderStatus.Cancelled, OrderStatus.Pending],
    ])('refuses to take an order from %s to %s, which the API would not accept', async (from, to) => {
      screen.server.order = orderWith({ status: from });
      const editor = await editorFor('o-1');

      editor.changeStatus(to);

      expect(save).not.toHaveBeenCalled();
    });

    it('has nothing to offer for a delivered or cancelled order', async () => {
      screen.server.order = orderWith({ status: OrderStatus.Delivered });
      const editor = await editorFor('o-1');

      expect(editor.nextStatuses()).toEqual([]);
      expect(editor.canChangeStatus()).toBe(false);
    });

    it('does nothing for a new order, which has no status to change yet', async () => {
      const editor = await editorFor(undefined);
      expect(editor.canChangeStatus()).toBe(false);
    });

    it('can be tried again after a failure, with the order as it was', async () => {
      const editor = await editorFor('o-1');
      save.mockReturnValueOnce(throwError(() => new Error('insufficient_stock')));

      editor.changeStatus(OrderStatus.Paid);
      await settle();

      expect(editor.isChangingStatus()).toBe(false);
      expect(editor.current()?.status).toBe(OrderStatus.Pending);
      expect(notifications.success).not.toHaveBeenCalled();
      expect(editor.canChangeStatus()).toBe(true);
    });

    it('does not start a second change while one is on its way', async () => {
      const editor = await editorFor('o-1');
      save.mockReturnValue(new Observable<Order>());

      editor.changeStatus(OrderStatus.Paid);
      editor.changeStatus(OrderStatus.Shipped);

      expect(save).toHaveBeenCalledTimes(1);
    });
  });

  describe('the customer', () => {
    it('is the one picked, or else the one on the shipping details', async () => {
      const editor = await editorFor('o-1');
      expect(editor.customerName()).toBe('Bea Buyer');
      expect(editor.customerEmail()).toBe('bea@example.com');

      editor.customerId.set('c-2');
      expect(editor.customerName()).toBe('Ada Lovelace');
    });

    it('stays among the options when it was removed from the list since', async () => {
      screen.server.order = orderWith({ customerId: 'c-gone', shipping: { cost: 0, details: { firstName: 'Old', lastName: 'Customer', email: 'old@example.com' } } as Order['shipping'] });
      const editor = await editorFor('o-1');

      expect(editor.customerOptions().map((option) => option.id)).toEqual(['c-1', 'c-2', 'c-gone']);
      expect(editor.customerOptions().at(-1)?.label).toBe('Old Customer');
    });
  });

  it('says who placed an order and who changed it last, calling the shop by its name', async () => {
    const editor = await editorFor('o-1');

    expect(editor.createdByLabel()).toBe('backoffice.order.origin_storefront');
    expect(editor.updatedByLabel()).toBe('admin');
  });
});
