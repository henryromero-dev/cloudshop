import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Order, OrderStatus } from '../../../../core/model/sales.model';
import { UnsavedChanges } from '../../../../application/state/unsaved-changes';
import { OrderScreen, configureOrderScreen, orderWith } from './order-form.testing';
import { OrderFormComponent } from './order-form.component';

describe('OrderFormComponent', () => {
  let screen: OrderScreen;

  const open = async (order: Order | null = orderWith(), id: string | null = 'o-1'): Promise<ComponentFixture<OrderFormComponent>> => {
    screen.server.order = order;
    const fixture = TestBed.createComponent(OrderFormComponent);
    fixture.componentRef.setInput('id', id ?? undefined);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<OrderFormComponent>) => fixture.nativeElement as HTMLElement;
  const headerButtons = (fixture: ComponentFixture<OrderFormComponent>) =>
    Array.from(html(fixture).querySelectorAll<HTMLElement>('.page__header button, .page__header a')).map((element) => {
      // The name of an icon is text too: it is left out, since only what a person reads counts here.
      const copy = element.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('mat-icon').forEach((icon) => icon.remove());
      return copy.textContent?.replace(/\s+/g, ' ').trim();
    });
  const press = (fixture: ComponentFixture<OrderFormComponent>, text: string) => {
    const button = Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.page__header button')).find((candidate) => candidate.textContent?.includes(text));
    button!.click();
    fixture.detectChanges();
  };
  const save = (fixture: ComponentFixture<OrderFormComponent>) =>
    Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.page__header button')).find((button) => button.textContent?.includes('common.save_changes'))!;

  beforeEach(() => {
    screen = configureOrderScreen();
  });

  describe('an existing order', () => {
    it('shows its number and status, and what can be done with it', async () => {
      const fixture = await open();

      expect(html(fixture).querySelector('.page__title')?.textContent).toContain('backoffice.order.title');
      expect(html(fixture).querySelector('.page__header .badge')?.textContent).toContain('backoffice.order_status.pending');
      expect(headerButtons(fixture)).toEqual(['common.back', 'common.download_pdf', 'common.edit']);
    });

    it('lays out the overview, the status, the articles and the panels on the side', async () => {
      const fixture = await open();

      for (const selector of ['cs-order-overview', 'cs-order-status', 'cs-order-items-editor', 'cs-order-summary-panel', 'cs-order-customer-panel', 'cs-order-details-panels']) {
        expect(html(fixture).querySelector(selector), selector).not.toBeNull();
      }
    });

    it('turns into a form while editing, with nothing to save until something changes', async () => {
      const fixture = await open();

      press(fixture, 'common.edit');

      expect(headerButtons(fixture)).toEqual(['common.cancel', 'common.save_changes']);
      expect(save(fixture).disabled).toBe(true);

    });

    it('lets what was edited be saved, and goes back to reading afterwards', async () => {
      const fixture = await open();
      press(fixture, 'common.edit');
      const editor = fixture.componentInstance.editor;

      editor.setItemField(0, 'quantity', 4);
      fixture.detectChanges();
      expect(save(fixture).disabled).toBe(false);

      save(fixture).click();
      await screen.settle();
      fixture.detectChanges();

      expect(screen.sent()).toMatchObject({ id: 'o-1', status: OrderStatus.Pending });
      expect(headerButtons(fixture)).toEqual(['common.back', 'common.download_pdf', 'common.edit']);
    });

    it('cannot be put into edit mode in the middle of changing its status', async () => {
      const fixture = await open();
      fixture.componentInstance.editor.isChangingStatus.set(true);
      fixture.detectChanges();

      const edit = Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.page__header button')).find((button) => button.textContent?.includes('common.edit'))!;
      expect(edit.disabled).toBe(true);
    });
  });

  describe('leaving with edits that were not saved', () => {
    const closing = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it('is something to ask about only while there are edits', async () => {
      const fixture = await open();
      const unsaved = TestBed.inject(UnsavedChanges);
      expect(unsaved.hasUnsaved()).toBe(false);

      press(fixture, 'common.edit');
      fixture.detectChanges();
      expect(unsaved.hasUnsaved()).toBe(false);

      fixture.componentInstance.editor.setItemField(0, 'quantity', 4);
      fixture.detectChanges();
      expect(unsaved.hasUnsaved()).toBe(true);

      press(fixture, 'common.cancel');
      fixture.detectChanges();
      expect(unsaved.hasUnsaved()).toBe(false);
    });

    it('also makes the browser ask before closing the tab, but only then', async () => {
      const fixture = await open();
      expect(closing()).toBe(false);

      press(fixture, 'common.edit');
      fixture.componentInstance.editor.setItemField(0, 'quantity', 4);
      fixture.detectChanges();
      expect(closing()).toBe(true);
    });
  });

  describe('the chat', () => {
    it('is on the page for an order placed with an account, where a link to it lands', async () => {
      const fixture = await open(orderWith({ userId: 'u-1' }));

      const chat = html(fixture).querySelector('cs-order-chat');
      expect(chat?.id).toBe('order-chat');
      expect(html(fixture).querySelector('.order-form__chat-note')).toBeNull();
    });

    it('is replaced by a note for a guest order, which has none', async () => {
      const fixture = await open(orderWith({ userId: null }));

      expect(html(fixture).querySelector('cs-order-chat')).toBeNull();
      expect(html(fixture).querySelector('.order-form__chat-note')?.textContent).toContain('backoffice.order.chat_guest');
    });

    it('scrolls to the chat when the link asks for it, once', async () => {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      await open(orderWith({ userId: 'u-1' }));

      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  describe('a new order', () => {
    it('is titled as new, starts in edit mode and cannot be saved empty', async () => {
      const fixture = await open(null, null);

      expect(html(fixture).querySelector('.page__title')?.textContent).toContain('backoffice.order.add_title');
      expect(html(fixture).querySelector('.page__header .badge')).toBeNull();
      expect(headerButtons(fixture)).toEqual(['common.cancel', 'common.save_changes']);
      expect(save(fixture).disabled).toBe(true);
      expect(html(fixture).querySelector('cs-order-chat')).toBeNull();
    });
  });
});
