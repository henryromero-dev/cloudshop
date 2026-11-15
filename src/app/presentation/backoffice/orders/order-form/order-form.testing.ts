import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { vi } from 'vitest';
import { UnreadMessagesStore } from '../../../../application/state/unread-messages.store';
import { Customer, Order, OrderInput, OrderItem, OrderStatus } from '../../../../core/model/sales.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { OrderChatRepository } from '../../../../core/ports/order-chat.repository';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { ProductRepository, ProductVariantOption } from '../../../../core/ports/product.repository';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { OrderEditor } from './order-editor';

export const item = (overrides: Partial<OrderItem> = {}): OrderItem => ({
  variantId: 'v-1',
  name: 'Camiseta',
  sku: 'TS-1',
  image: '',
  quantity: 2,
  price: 20,
  discount: 0,
  tax: 10,
  total: 44,
  ...overrides,
});

export const orderWith = (overrides: Partial<Order> = {}): Order =>
  ({
    id: 'o-1',
    number: 'BD-1001',
    customerId: 'c-1',
    status: OrderStatus.Pending,
    items: [item()],
    subtotal: 40,
    discount: 0,
    tax: 4,
    total: 44,
    createdAt: '2026-11-15T12:00:00.000Z',
    updatedAt: '2026-11-15T12:00:00.000Z',
    createdBy: 'storefront',
    updatedBy: 'admin',
    ...overrides,
  }) as Order;

export const option = (overrides: Partial<ProductVariantOption> = {}): ProductVariantOption =>
  ({ variantId: 'v-2', name: 'Gorra', sku: 'CAP-1', image: '', price: 10, discount: 5, tax: 0, ...overrides }) as ProductVariantOption;

export const customers = [
  { id: 'c-1', firstName: 'Bea', lastName: 'Buyer', email: 'bea@example.com', phone: '0414', address: 'Calle 1', loyaltyPoints: 3 },
  { id: 'c-2', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phone: '0424', address: 'Calle 2', loyaltyPoints: 0 },
] as Customer[];

/** What a test of the order screen can steer and look at: the order the server has, and what was asked of it. */
export interface OrderScreen {
  server: { order: Order | null };
  getById: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.fn>;
  notifications: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  confirm: ReturnType<typeof vi.fn>;
  listAllVariants: ReturnType<typeof vi.fn>;
  /** Waits for what the screen asked of the server to arrive and be shown. */
  settle: () => Promise<void>;
  sent: () => OrderInput;
}

/** Sets up the test module with everything the order screen talks to replaced by stand-ins. */
export function configureOrderScreen(): OrderScreen {
  const server = { order: orderWith() as Order | null };
  const getById = vi.fn((): Observable<Order | null> => of(server.order));
  const save = vi.fn((input: OrderInput) => {
    server.order = orderWith({ id: input.id ?? 'new-id', status: input.status, items: input.items, customerId: input.customerId });
    return of(server.order);
  });
  const notifications = { success: vi.fn(), error: vi.fn() };
  const confirm = vi.fn((): Observable<boolean> => of(true));
  const listAllVariants = vi.fn(() => of([option()]));

  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    providers: [
      provideRouter([]),
      OrderEditor,
      { provide: OrderRepository, useValue: { getById, save, downloadPdf: () => of(new Blob(['pdf'])) } },
      { provide: CustomerRepository, useValue: { listAll: () => of(customers) } },
      { provide: ProductRepository, useValue: { listAllVariants } },
      { provide: ConfirmDialogService, useValue: { confirm } },
      { provide: NotificationService, useValue: notifications },
      { provide: LanguageService, useValue: { active: signal('en') } },
      {
        provide: OrderChatRepository,
        useValue: { conversation: () => of({ open: true, messages: [] }), markRead: () => of(undefined), attachment: () => of(new Blob()) },
      },
      { provide: UnreadMessagesStore, useValue: { refresh: vi.fn(), threads: signal(0).asReadonly() } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;

  const settle = async () => {
    TestBed.tick();
    await TestBed.inject(ApplicationRef).whenStable();
    TestBed.tick();
  };
  return { server, getById, save, navigate, notifications, confirm, listAllVariants, settle, sent: () => save.mock.calls.at(-1)![0] as OrderInput };
}
