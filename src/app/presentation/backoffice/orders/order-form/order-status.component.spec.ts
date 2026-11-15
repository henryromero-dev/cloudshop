import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderStatus } from '../../../../core/model/sales.model';
import { OrderEditor } from './order-editor';
import { OrderScreen, configureOrderScreen, orderWith } from './order-form.testing';
import { OrderStatusComponent } from './order-status.component';

describe('OrderStatusComponent', () => {
  let screen: OrderScreen;

  const open = async (order: Order | null, id: string | null = 'o-1'): Promise<ComponentFixture<OrderStatusComponent>> => {
    screen.server.order = order;
    TestBed.inject(OrderEditor).id.set(id ?? undefined);
    await screen.settle();
    const fixture = TestBed.createComponent(OrderStatusComponent);
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<OrderStatusComponent>) => fixture.nativeElement as HTMLElement;
  const buttons = (fixture: ComponentFixture<OrderStatusComponent>) => Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.order-status__action'));
  const labels = (fixture: ComponentFixture<OrderStatusComponent>) => buttons(fixture).map((button) => button.textContent?.replace(/\s+/g, ' ').trim());

  beforeEach(() => {
    screen = configureOrderScreen();
  });

  describe('where the order is', () => {
    it('marks the step it is at, and the ones already done', async () => {
      const fixture = await open(orderWith({ status: OrderStatus.Shipped }));

      const steps = Array.from(html(fixture).querySelectorAll('.order-status__step'));
      expect(steps).toHaveLength(4);
      expect(steps.map((step) => step.classList.contains('order-status__step--done'))).toEqual([true, true, false, false]);
      expect(steps[2].getAttribute('aria-current')).toBe('step');
    });

    it('says it was cancelled instead of showing the steps', async () => {
      const fixture = await open(orderWith({ status: OrderStatus.Cancelled }));

      expect(html(fixture).querySelector('.order-status__steps')).toBeNull();
      expect(html(fixture).querySelector('.order-status__cancelled')?.textContent).toContain('backoffice.order.cancelled_note');
    });
  });

  describe('what can be done next', () => {
    it('offers only the statuses the API accepts, the next step first and cancelling last', async () => {
      const fixture = await open(orderWith({ status: OrderStatus.Paid }));

      expect(labels(fixture)).toEqual([
        expect.stringContaining('backoffice.order.action.shipped'),
        expect.stringContaining('backoffice.order.action.delivered'),
        expect.stringContaining('backoffice.order.action.cancelled'),
      ]);
    });

    it('makes the next step the main action, and cancelling the dangerous one', async () => {
      const fixture = await open(orderWith());
      const [next, skip, , cancel] = buttons(fixture);

      expect(next.classList.contains('mat-mdc-unelevated-button')).toBe(true);
      expect(skip.classList.contains('mat-mdc-outlined-button')).toBe(true);
      expect(cancel.classList.contains('tone--danger')).toBe(true);
      expect(cancel.textContent).toContain('backoffice.order.action.cancelled');
    });

    it('puts an icon and its text in one box, so they line up', async () => {
      const fixture = await open(orderWith());

      for (const button of buttons(fixture)) {
        const content = button.querySelector('.order-status__action-content');
        expect(content?.querySelector('mat-icon')).not.toBeNull();
      }
    });

    it('moves a step on with one click, no questions asked, for payment and shipping', async () => {
      const fixture = await open(orderWith());

      buttons(fixture)[0].click();
      await screen.settle();

      expect(screen.sent()).toMatchObject({ id: 'o-1', status: OrderStatus.Paid });
      expect(screen.confirm).not.toHaveBeenCalled();
      fixture.detectChanges();
      expect(labels(fixture)[0]).toContain('backoffice.order.action.shipped');
    });

    it.each([
      [OrderStatus.Delivered, 'delivered'],
      [OrderStatus.Cancelled, 'cancelled'],
    ])('asks first for %s, which cannot be undone, and does it if the user agrees', async (target, key) => {
      const fixture = await open(orderWith({ status: OrderStatus.Shipped }));
      const button = buttons(fixture).find((candidate) => candidate.textContent?.includes(`action.${key}`))!;

      button.click();
      await screen.settle();

      expect(screen.confirm).toHaveBeenCalledWith({
        titleKey: `backoffice.order.confirm.${key}.title`,
        messageKey: `backoffice.order.confirm.${key}.message`,
      });
      expect(screen.sent()).toMatchObject({ status: target });
    });

    it('does nothing when the user changes their mind', async () => {
      screen.confirm.mockReturnValue(of(false));
      const fixture = await open(orderWith());

      buttons(fixture).at(-1)!.click();
      await screen.settle();

      expect(screen.confirm).toHaveBeenCalledOnce();
      expect(screen.save).not.toHaveBeenCalled();
    });

    it('waits while the order is being edited, and says why', async () => {
      const fixture = await open(orderWith());
      TestBed.inject(OrderEditor).startEditing();
      fixture.detectChanges();

      expect(buttons(fixture).every((button) => button.disabled)).toBe(true);
      expect(html(fixture).textContent).toContain('backoffice.order.status_editing_hint');
    });

    it.each([OrderStatus.Delivered, OrderStatus.Cancelled])('has nothing to do for an order that is %s, and says it is closed', async (status) => {
      const fixture = await open(orderWith({ status }));

      expect(buttons(fixture)).toHaveLength(0);
      expect(html(fixture).textContent).toContain('backoffice.order.final_note');
    });
  });

  describe('the stock', () => {
    it('is explained for a storefront order that is still pending', async () => {
      const fixture = await open(orderWith({ payment: { method: 'contact' } as Order['payment'], stockReserved: false }));
      expect(html(fixture).textContent).toContain('backoffice.order.stock_not_taken');
    });

    it('is explained for an order that holds units', async () => {
      const fixture = await open(orderWith({ status: OrderStatus.Paid, payment: { method: 'paypal' } as Order['payment'], stockReserved: true }));
      expect(html(fixture).textContent).toContain('backoffice.order.stock_held');
    });

    it('is not mentioned for an order made in the back office', async () => {
      const fixture = await open(orderWith({ payment: undefined }));
      expect(html(fixture).textContent).not.toContain('backoffice.order.stock_');
    });
  });

  describe('a new order', () => {
    it('has no step to move on from: it only picks the status it starts with', async () => {
      const fixture = await open(null, null);

      expect(buttons(fixture)).toHaveLength(0);
      expect(html(fixture).querySelector('.order-status__steps')).toBeNull();
      expect(html(fixture).querySelector('mat-select')).not.toBeNull();
    });
  });
});
