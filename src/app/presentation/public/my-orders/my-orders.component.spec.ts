import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderStatus } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { OrderChatRepository } from '../../../core/ports/order-chat.repository';
import { LanguageService } from '../../shared/services/language.service';
import { MyOrdersComponent } from './my-orders.component';

const order = (id: string, status: OrderStatus): Order =>
  ({ id, number: `BD-${id}`, status, items: [], total: 10, createdAt: '2026-11-15T12:00:00.000Z' }) as unknown as Order;

describe('MyOrdersComponent', () => {
  let fixture: ComponentFixture<MyOrdersComponent>;

  const open = async (orders: Order[], unread: { orderId: string; count: number }[] = []) => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: LanguageService, useValue: { active: signal('en') } },
        { provide: CheckoutRepository, useValue: { listMine: () => of(orders) } },
        { provide: OrderChatRepository, useValue: { unreadByOrder: () => of(unread) } },
      ],
    });
    fixture = TestBed.createComponent(MyOrdersComponent);
    fixture.detectChanges();
    // The unread counts are asked on a timer, so they arrive a moment after the list.
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fixture.whenStable();
    TestBed.tick();
    fixture.detectChanges();
  };
  const html = () => fixture.nativeElement as HTMLElement;
  const numbers = (group: Element) => Array.from(group.querySelectorAll('.order-card__number')).map((n) => n.textContent);

  it('puts the orders still on their way first, and the finished ones after', async () => {
    await open([order('1', OrderStatus.Delivered), order('2', OrderStatus.Pending), order('3', OrderStatus.Cancelled), order('4', OrderStatus.Shipped)]);

    const groups = Array.from(html().querySelectorAll('.orders__group'));
    expect(groups).toHaveLength(2);
    expect(numbers(groups[0])).toEqual(['BD-2', 'BD-4']);
    expect(numbers(groups[1])).toEqual(['BD-1', 'BD-3']);
  });

  it('titles each group with how many orders it has', async () => {
    await open([order('1', OrderStatus.Delivered), order('2', OrderStatus.Pending), order('4', OrderStatus.Paid)]);

    const titles = Array.from(html().querySelectorAll('.orders__group-title')).map((title) => title.textContent?.replace(/\s+/g, ' ').trim());
    expect(titles).toEqual(['public.orders.in_progress 2', 'public.orders.past 1']);
  });

  it.each([OrderStatus.Pending, OrderStatus.Delivered])('has no titles when every order is the same kind (%s)', async (status) => {
    await open([order('1', status), order('2', status)]);

    expect(html().querySelectorAll('.orders__group-title')).toHaveLength(0);
    expect(html().querySelectorAll('cs-order-card')).toHaveLength(2);
  });

  it('hands each card the replies waiting in its own order', async () => {
    await open([order('1', OrderStatus.Pending), order('2', OrderStatus.Paid)], [{ orderId: '2', count: 5 }]);

    const cards = Array.from(html().querySelectorAll('cs-order-card'));
    expect(cards[0].querySelector('.order-card__unread')).toBeNull();
    expect(cards[1].querySelector('.order-card__unread')?.textContent?.trim()).toBe('5');
  });

  it('invites to start shopping when there are no orders', async () => {
    await open([]);

    expect(html().querySelector('.orders__empty')).not.toBeNull();
    expect(html().querySelector('cs-order-card')).toBeNull();
  });

  it('says what the screen is for with the hint style of the rest of the app', async () => {
    await open([]);

    expect(html().querySelector('.orders__subtitle')?.classList.contains('hint')).toBe(true);
  });
});
