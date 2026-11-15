import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { Order, OrderItem, OrderStatus } from '../../../../core/model/sales.model';
import { LanguageService } from '../../../shared/services/language.service';
import { OrderCardComponent } from './order-card.component';

const item = (overrides: Partial<OrderItem> = {}): OrderItem => ({
  variantId: 'v-1',
  name: 'Camiseta',
  sku: 'TS-1',
  image: '/api/media/images/2026/11/red.webp',
  quantity: 2,
  price: 20,
  discount: 0,
  tax: 10,
  total: 44,
  ...overrides,
});

const orderWith = (overrides: Partial<Order> = {}): Order =>
  ({ id: 'o-1', number: 'BD-1001', status: OrderStatus.Pending, items: [item()], total: 44, createdAt: '2026-11-15T12:00:00.000Z', ...overrides }) as Order;

describe('OrderCardComponent', () => {
  let fixture: ComponentFixture<OrderCardComponent>;

  const show = (order: Order, unread = 0) => {
    fixture.componentRef.setInput('order', order);
    fixture.componentRef.setInput('unread', unread);
    fixture.detectChanges();
  };
  const html = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [provideRouter([]), { provide: LanguageService, useValue: { active: signal('en') } }],
    });
    fixture = TestBed.createComponent(OrderCardComponent);
  });

  it('says what the order is, when it was made and how much it came to', () => {
    show(orderWith());

    expect(html().querySelector('.order-card__number')?.textContent).toBe('BD-1001');
    expect(html().querySelector('.badge')?.textContent).toContain('backoffice.order_status.pending');
    expect(html().querySelector('.order-card__total')?.textContent).toContain('44');
    expect(html().querySelector('.order-card__units')?.textContent).toContain('public.orders.units');
  });

  it('opens the order from the card, with one link over the whole of it', () => {
    show(orderWith());

    expect(html().querySelector('.order-card__link')?.getAttribute('href')).toBe('/orders/o-1');
  });

  it('shows where the order is on its way, and nothing for a cancelled one', () => {
    show(orderWith({ status: OrderStatus.Shipped }));
    expect(html().querySelector('cs-order-progress ol')).not.toBeNull();

    show(orderWith({ status: OrderStatus.Cancelled }));
    expect(html().querySelector('cs-order-progress ol')).toBeNull();
  });

  describe('the chat', () => {
    it.each([OrderStatus.Pending, OrderStatus.Paid, OrderStatus.Shipped])('is one click away while the order is %s, landing on the chat', (status) => {
      show(orderWith({ status }));

      expect(html().querySelector('.order-card__chat')?.getAttribute('href')).toBe('/orders/o-1#chat');
    });

    it.each([OrderStatus.Delivered, OrderStatus.Cancelled])('is not offered once the order is %s, since nobody can write in it anymore', (status) => {
      show(orderWith({ status }));

      expect(html().querySelector('.order-card__chat')).toBeNull();
    });

    it('is not nested inside the link of the card, which would be invalid', () => {
      show(orderWith());

      expect(html().querySelector('a a')).toBeNull();
    });

    it('says how many replies wait to be read, and nothing when none do', () => {
      show(orderWith(), 3);
      const unread = html().querySelector('.order-card__unread')!;
      expect(unread.textContent?.trim()).toBe('3');
      expect(unread.getAttribute('aria-label')).toBe('chat.unread: 3');

      show(orderWith(), 0);
      expect(html().querySelector('.order-card__unread')).toBeNull();
    });
  });

  describe('what is in the order', () => {
    it('shows the first articles, and how many more there are', () => {
      show(orderWith({ items: Array.from({ length: 6 }, (_, index) => item({ variantId: `v-${index}`, quantity: 1 })) }));

      expect(html().querySelectorAll('.order-card__image')).toHaveLength(4);
      expect(html().querySelector('.order-card__more')?.textContent).toBe('+2');
      expect(html().querySelector('.order-card__units')?.textContent).toContain('public.orders.units');
    });

    it('has no "more" mark when everything fits', () => {
      show(orderWith());

      expect(html().querySelector('.order-card__more')).toBeNull();
    });
  });
});
