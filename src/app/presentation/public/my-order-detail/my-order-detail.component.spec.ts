import { Component, input, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { Order, OrderStatus } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { ReviewRepository } from '../../../core/ports/review.repository';
import { OrderChatComponent } from '../../shared/components/order-chat/order-chat.component';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';
import { MyOrderDetailComponent } from './my-order-detail.component';

@Component({ selector: 'cs-order-chat', standalone: true, template: 'chat' })
class ChatStub {
  public readonly orderId = input.required<string>();
  public readonly audience = input.required<string>();
}

const order = (overrides: Partial<Order> = {}): Order =>
  ({ id: 'o-1', number: 'BD-1', status: OrderStatus.Paid, userId: 'u-1', items: [], total: 10, subtotal: 10, createdAt: '2026-11-15T12:00:00.000Z', ...overrides }) as unknown as Order;

describe('MyOrderDetailComponent', () => {
  let fixture: ComponentFixture<MyOrderDetailComponent>;
  const scrollIntoView = vi.fn();
  let getOrder: ReturnType<typeof vi.fn>;
  let markReceived: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;
  let reviewedInOrder: ReturnType<typeof vi.fn>;

  const open = async (found: Order | null, { user = 'u-1', fragment = null }: { user?: string | null; fragment?: string | null } = {}) => {
    getOrder.mockReturnValue(of(found));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { fragment: of(fragment) } },
        { provide: LanguageService, useValue: { active: signal('en') } },
        { provide: AuthStore, useValue: { user: signal(user ? { id: user } : null) } },
        { provide: CheckoutRepository, useValue: { getOrder, markReceived } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
        { provide: ReviewRepository, useValue: { reviewedInOrder } },
      ],
    }).overrideComponent(MyOrderDetailComponent, { remove: { imports: [OrderChatComponent] }, add: { imports: [ChatStub] } });
    fixture = TestBed.createComponent(MyOrderDetailComponent);
    fixture.componentRef.setInput('id', 'o-1');
    for (let round = 0; round < 3; round++) {
      fixture.detectChanges();
      await fixture.whenStable();
      TestBed.tick();
    }
    fixture.detectChanges();
  };
  const html = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    getOrder = vi.fn();
    markReceived = vi.fn(() => of(order({ status: OrderStatus.Delivered })));
    success = vi.fn();
    reviewedInOrder = vi.fn(() => of([]));
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the four steps the order goes through, and where it is', async () => {
    await open(order({ status: OrderStatus.Shipped }));

    expect(html().querySelectorAll('.progress__step')).toHaveLength(4);
    expect(html().querySelector('.progress__step--current')).not.toBeNull();
  });

  it('has the chat with the store for the account that placed the order', async () => {
    await open(order());

    expect(html().querySelector('cs-order-chat#order-chat')).not.toBeNull();
  });

  it.each([['another account', 'u-2'], ['nobody signed in', null]])('has no chat for %s', async (_who, user) => {
    await open(order(), { user });

    expect(html().querySelector('cs-order-chat')).toBeNull();
  });

  it('lands on the chat when it comes from "write to the store" in the list', async () => {
    await open(order(), { fragment: 'chat' });

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('stays at the top when opened without that fragment', async () => {
    await open(order());

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  describe('saying the order arrived', () => {
    const received = () => html().querySelector<HTMLButtonElement>('.detail__receipt button');

    it('is offered to the owner of an order that was shipped', async () => {
      await open(order({ status: OrderStatus.Shipped }));

      expect(received()).not.toBeNull();
    });

    it.each([OrderStatus.Pending, OrderStatus.Paid, OrderStatus.Delivered, OrderStatus.Cancelled])('is not offered while the order is %s', async (status) => {
      await open(order({ status }));

      expect(received()).toBeNull();
    });

    it('is not offered to anyone but the owner', async () => {
      await open(order({ status: OrderStatus.Shipped }), { user: 'u-2' });

      expect(received()).toBeNull();
    });

    it('tells the store, thanks the customer, and asks for the order again', async () => {
      await open(order({ status: OrderStatus.Shipped }));
      const asked = getOrder.mock.calls.length;

      received()!.click();
      for (let round = 0; round < 3; round++) {
        await fixture.whenStable();
        TestBed.tick();
        fixture.detectChanges();
      }

      expect(markReceived).toHaveBeenCalledWith('o-1');
      expect(success).toHaveBeenCalledWith('public.orders.received_thanks');
      expect(getOrder.mock.calls.length).toBeGreaterThan(asked);
    });
  });

  describe('reviewing what arrived', () => {
    const items = [
      { variantId: 'v-1', productId: 'p-1', name: 'Tee', sku: 'T', image: '', quantity: 1, price: 10, discount: 0, tax: 0, total: 10 },
      { variantId: 'v-2', name: 'Gone', sku: 'G', image: '', quantity: 1, price: 10, discount: 0, tax: 0, total: 10 },
    ];
    const links = () => Array.from(html().querySelectorAll('.lines__review'));

    it('has a way into the reviews of each product of a delivered order, landing on them', async () => {
      await open(order({ status: OrderStatus.Delivered, items }));

      expect(links()).toHaveLength(1);
      expect(links()[0].getAttribute('href')).toBe('/product/p-1#reviews');
    });

    it('says "already reviewed" instead of offering the link for the products that were', async () => {
      reviewedInOrder.mockReturnValue(of(['p-1']));
      await open(order({ status: OrderStatus.Delivered, items }));

      expect(reviewedInOrder).toHaveBeenCalledWith('o-1');
      expect(links()).toHaveLength(0);
      expect(html().querySelectorAll('.lines__reviewed')).toHaveLength(1);
    });

    it('does not ask which were reviewed until the order is one that can be reviewed', async () => {
      await open(order({ status: OrderStatus.Shipped, items }));

      expect(reviewedInOrder).not.toHaveBeenCalled();
    });

    it.each([OrderStatus.Shipped, OrderStatus.Cancelled])('has none while the order is %s', async (status) => {
      await open(order({ status, items }));

      expect(links()).toHaveLength(0);
    });

    it('has none for anyone but the owner', async () => {
      await open(order({ status: OrderStatus.Delivered, items }), { user: 'u-2' });

      expect(links()).toHaveLength(0);
    });
  });
});
