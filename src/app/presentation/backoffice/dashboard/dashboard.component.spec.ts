import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnreadMessagesStore } from '../../../application/state/unread-messages.store';
import { InboxThread, MessageSender } from '../../../core/model/order-chat.model';
import { OrderStatus } from '../../../core/model/sales.model';
import { DashboardRepository } from '../../../core/ports/dashboard.repository';
import { OrderChatRepository } from '../../../core/ports/order-chat.repository';
import { LanguageService } from '../../shared/services/language.service';
import { DashboardComponent } from './dashboard.component';

const thread = (overrides: Partial<InboxThread> = {}): InboxThread => ({
  orderId: 'o-1',
  orderNumber: 'BD-1001',
  orderStatus: OrderStatus.Pending,
  customerName: 'Bea Buyer',
  lastMessage: { sender: MessageSender.Customer, body: '¿Cuándo llega?', hasAttachment: false, createdAt: '2026-11-15T12:00:00.000Z' },
  unread: 2,
  ...overrides,
});

describe('DashboardComponent', () => {
  let inbox: ReturnType<typeof vi.fn>;
  let waiting: ReturnType<typeof signal<number>>;

  const open = async (): Promise<ComponentFixture<DashboardComponent>> => {
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<DashboardComponent>) => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    waiting = signal(0);
    inbox = vi.fn(() => of({ items: [thread(), thread({ orderId: 'o-2', orderNumber: 'BD-1002', unread: 0 })], total: 2, page: 1, pageSize: 5 }));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        {
          provide: DashboardRepository,
          useValue: { getStats: () => of({ products: 3, categories: 2, customers: 5, orders: 7, revenue: 100, lowStockVariants: 1 }) },
        },
        { provide: OrderChatRepository, useValue: { inbox } },
        { provide: UnreadMessagesStore, useValue: { threads: waiting.asReadonly(), refresh: vi.fn() } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('shows the latest conversations next to the numbers of the store', async () => {
    const fixture = await open();

    expect(html(fixture).querySelectorAll('.dashboard__card').length).toBeGreaterThan(0);
    const rows = Array.from(html(fixture).querySelectorAll('cs-messages-panel tbody tr'));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('BD-1001');
    expect(rows[0].textContent).toContain('¿Cuándo llega?');
  });

  it('asks for only a handful, and once (a loop here once froze the browser)', async () => {
    const fixture = await open();

    await vi.advanceTimersByTimeAsync(1_000);
    fixture.detectChanges();

    expect(inbox).toHaveBeenCalledTimes(1);
    expect(inbox).toHaveBeenCalledWith({ page: 1, pageSize: 5 });
  });

  it('leads to the whole list, and says how many conversations wait for an answer', async () => {
    waiting.set(3);
    const fixture = await open();

    const all = html(fixture).querySelector<HTMLAnchorElement>('.messages-panel__all')!;
    expect(all.getAttribute('href')).toBe('/backoffice/messages');
    expect(html(fixture).querySelector('.messages-panel__unread')?.textContent?.trim()).toBe('3');
  });

  it('shows no counter when nothing is waiting', async () => {
    const fixture = await open();

    expect(html(fixture).querySelector('.messages-panel__unread')).toBeNull();
  });

  it('links each conversation to the chat of its order', async () => {
    const fixture = await open();

    const link = html(fixture).querySelector<HTMLAnchorElement>('cs-messages-panel .messages__order')!;
    expect(link.getAttribute('href')).toBe('/backoffice/order/o-1#chat');
  });
});
