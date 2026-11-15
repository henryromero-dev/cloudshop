import { Component, input, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { Order, OrderStatus } from '../../../core/model/sales.model';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { OrderChatComponent } from '../../shared/components/order-chat/order-chat.component';
import { LanguageService } from '../../shared/services/language.service';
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

  const open = async (found: Order | null, { user = 'u-1', fragment = null }: { user?: string | null; fragment?: string | null } = {}) => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { fragment: of(fragment) } },
        { provide: LanguageService, useValue: { active: signal('en') } },
        { provide: AuthStore, useValue: { user: signal(user ? { id: user } : null) } },
        { provide: CheckoutRepository, useValue: { getOrder: () => of(found) } },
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
});
