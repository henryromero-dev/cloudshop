import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UnreadMessagesStore } from '../../../application/state/unread-messages.store';
import { InboxThread, MessageSender } from '../../../core/model/order-chat.model';
import { Page } from '../../../core/model/page.model';
import { OrderStatus } from '../../../core/model/sales.model';
import { OrderChatRepository } from '../../../core/ports/order-chat.repository';
import { LanguageService } from '../../shared/services/language.service';
import { MessagesInboxComponent } from './messages-inbox.component';

const thread = (overrides: Partial<InboxThread> = {}): InboxThread => ({
  orderId: 'o-1',
  orderNumber: 'BD-1001',
  orderStatus: OrderStatus.Pending,
  customerName: 'Bea Buyer',
  lastMessage: { sender: MessageSender.Customer, body: '¿Cuándo llega?', hasAttachment: false, createdAt: '2026-11-15T12:00:00.000Z' },
  unread: 2,
  ...overrides,
});

describe('MessagesInboxComponent', () => {
  let answer: Page<InboxThread>;
  let inbox: ReturnType<typeof vi.fn>;
  let refresh: ReturnType<typeof vi.fn>;

  const open = async (): Promise<ComponentFixture<MessagesInboxComponent>> => {
    const fixture = TestBed.createComponent(MessagesInboxComponent);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<MessagesInboxComponent>) => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    answer = { items: [thread()], total: 1, page: 1, pageSize: 10 };
    inbox = vi.fn(() => of(answer));
    refresh = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: OrderChatRepository, useValue: { inbox } },
        { provide: UnreadMessagesStore, useValue: { refresh } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('lists the conversations with who wrote last, and how many messages wait for an answer', async () => {
    answer = {
      items: [
        thread(),
        thread({
          orderId: 'o-2',
          orderNumber: 'BD-1002',
          unread: 0,
          lastMessage: { sender: MessageSender.Admin, body: '', hasAttachment: true, createdAt: '2026-11-14T09:00:00.000Z' },
        }),
      ],
      total: 2,
      page: 1,
      pageSize: 10,
    };
    const fixture = await open();

    const rows = Array.from(html(fixture).querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('BD-1001');
    expect(rows[0].textContent).toContain('¿Cuándo llega?');
    expect(rows[0].querySelector('.messages__unread')?.textContent?.trim()).toBe('2');
    expect(rows[1].textContent).toContain('chat.you');
    expect(rows[1].textContent).toContain('chat.photo');
    expect(rows[1].querySelector('.messages__unread')).toBeNull();
  });

  it('says there is nothing yet', async () => {
    answer = { items: [], total: 0, page: 1, pageSize: 10 };
    const fixture = await open();

    expect(html(fixture).textContent).toContain('backoffice.messages.empty');
  });

  it('asks once, refreshes the menu counter, and does not restart itself when its own state changes (it once froze the browser)', async () => {
    const fixture = await open();

    await vi.advanceTimersByTimeAsync(1_000);
    fixture.detectChanges();

    expect(inbox).toHaveBeenCalledTimes(1);
    expect(inbox).toHaveBeenCalledWith({ page: 1, pageSize: 10 });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('looks again on its own every half minute, so a new message shows up without reloading', async () => {
    const fixture = await open();

    await vi.advanceTimersByTimeAsync(30_000);
    fixture.detectChanges();
    expect(inbox).toHaveBeenCalledTimes(2);

    answer = { items: [thread({ orderNumber: 'BD-2000' })], total: 1, page: 1, pageSize: 10 };
    await vi.advanceTimersByTimeAsync(30_000);
    fixture.detectChanges();
    expect(html(fixture).textContent).toContain('BD-2000');
  });

  it('goes to the page that was asked for, and stops asking for the one it left', async () => {
    const fixture = await open();

    fixture.componentInstance.page.set(2);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);

    expect(inbox).toHaveBeenLastCalledWith({ page: 2, pageSize: 10 });
    const calls = inbox.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(inbox).toHaveBeenCalledTimes(calls + 1);
  });

  it('opens the order of a conversation, at its chat', async () => {
    const fixture = await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    html(fixture).querySelector<HTMLElement>('tbody tr')!.click();

    expect(navigate).toHaveBeenCalledWith(['/backoffice/order', 'o-1'], { fragment: 'chat' });
  });
});
