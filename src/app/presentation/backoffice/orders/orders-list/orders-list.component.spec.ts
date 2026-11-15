import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, OrderSummary } from '../../../../core/model/sales.model';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { LanguageService } from '../../../shared/services/language.service';
import { OrdersListComponent } from './orders-list.component';

const summary = (overrides: Partial<OrderSummary> = {}): OrderSummary => ({
  id: 'o-1',
  number: 'BD-1001',
  customerName: 'Bea Buyer',
  status: OrderStatus.Pending,
  total: 40,
  createdAt: '2026-11-15T12:00:00.000Z',
  hasAccount: true,
  unreadMessages: 0,
  ...overrides,
});

describe('OrdersListComponent', () => {
  let orders: OrderSummary[];

  const open = async (): Promise<ComponentFixture<OrdersListComponent>> => {
    const fixture = TestBed.createComponent(OrdersListComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };
  const rows = (fixture: ComponentFixture<OrdersListComponent>) => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));

  beforeEach(() => {
    orders = [];
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: OrderRepository, useValue: { list: () => of({ items: orders, total: orders.length, page: 1, pageSize: 10 }) } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });

  it('gives access to the chat of an order placed with an account, landing on it', async () => {
    orders = [summary()];
    const fixture = await open();

    const chat = rows(fixture)[0].querySelector<HTMLAnchorElement>('.orders-chat')!;
    expect(chat.getAttribute('href')).toBe('/backoffice/order/o-1#chat');
    expect(chat.getAttribute('aria-label')).toBe('chat.title.admin');
    expect(chat.querySelector('.orders-chat__badge')).toBeNull();
  });

  it('shows how many customer messages wait for an answer', async () => {
    orders = [summary({ unreadMessages: 3 })];
    const fixture = await open();

    const chat = rows(fixture)[0].querySelector<HTMLAnchorElement>('.orders-chat')!;
    expect(chat.querySelector('.orders-chat__badge')?.textContent?.trim()).toBe('3');
    expect(chat.getAttribute('aria-label')).toBe('chat.title.admin: 3');
  });

  it('offers no chat for a guest order, which has none', async () => {
    orders = [summary({ id: 'o-2', number: 'BD-1002', hasAccount: false })];
    const fixture = await open();

    expect(rows(fixture)[0].querySelector('.orders-chat')).toBeNull();
  });

  it('keeps opening the order with the edit button', async () => {
    orders = [summary()];
    const fixture = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    rows(fixture)[0].querySelector<HTMLButtonElement>('button')!.click();

    expect(navigate).toHaveBeenCalledWith(['/backoffice/order', 'o-1']);
  });
});
