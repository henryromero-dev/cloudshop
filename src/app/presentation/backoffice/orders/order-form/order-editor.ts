import { DestroyRef, Injectable, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { calculateItemTotal, calculateOrderTotals } from '../../../../core/model/pricing';
import { hasIssues, itemIssues } from '../../../../core/model/order-item-rules';
import { canMoveTo, itemsEditable, nextStatuses } from '../../../../core/model/order-status';
import { OrderInput, OrderItem, OrderStatus } from '../../../../core/model/sales.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { ProductVariantOption } from '../../../../core/ports/product.repository';
import { NotificationService } from '../../../shared/services/notification.service';

export type EditableItemField = 'quantity' | 'discount' | 'tax';

const sameItems = (a: OrderItem[], b: OrderItem[]): boolean =>
  a.length === b.length &&
  a.every((item, index) => {
    const other = b[index];
    return item.variantId === other.variantId && item.quantity === other.quantity && item.discount === other.discount && item.tax === other.tax;
  });

/**
 * Everything the order screen knows and does, apart from how it looks: the order (or the new one being made), the
 * draft of what is being edited, and what saving or changing its status means. One per screen, so the parts of the
 * screen share it and it goes away with the page.
 */
@Injectable()
export class OrderEditor {
  private readonly orders = inject(OrderRepository);
  private readonly customerRepository = inject(CustomerRepository);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  /** The order being looked at; none while making a new one. */
  public readonly id = signal<string | undefined>(undefined);
  public readonly order = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.orders.getById(params) : of(null)),
  });
  public readonly customers = safeResource({ stream: () => this.customerRepository.listAll() });

  public readonly current = computed(() => this.order.value() ?? null);
  public readonly isNew = computed(() => !this.id());
  public readonly isEditing = linkedSignal(() => this.isNew());
  public readonly isSaving = signal(false);
  public readonly isChangingStatus = signal(false);

  /** The draft: what is shown and edited, which is only saved when asked to. */
  public readonly customerId = signal('');
  public readonly items = signal<OrderItem[]>([]);
  /** The status a new order starts with. An existing one changes through `changeStatus`. */
  public readonly initialStatus = signal<OrderStatus>(OrderStatus.Pending);

  /** Set once the draft is saved or thrown away on purpose, so leaving the page is not taken for losing it. */
  private readonly settled = signal(false);

  public readonly isBusy = computed(() => this.order.isLoading() || this.isSaving() || this.isChangingStatus());
  public readonly rows = computed(() =>
    this.items().map((item, index) => ({ item, index, total: calculateItemTotal(item), issues: itemIssues(item) })),
  );
  public readonly totals = computed(() => calculateOrderTotals(this.items()));
  public readonly promoCode = computed(() => this.current()?.promo?.code ?? null);
  public readonly promoDiscount = computed(() => this.current()?.promo?.discount ?? 0);
  public readonly shippingCost = computed(() => this.current()?.shipping?.cost ?? 0);
  public readonly grandTotal = computed(
    () => Math.max(0, Math.round((this.totals().total - this.promoDiscount() + this.shippingCost()) * 100) / 100),
  );
  public readonly unitCount = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));

  /** The articles cannot be edited once the order has moved on from pending: the API refuses it. */
  public readonly itemsLocked = computed(() => {
    const loaded = this.current();
    return !!loaded && !itemsEditable(loaded.status);
  });
  /** Lines of a product that was removed cannot be sent again: they have to be taken off first. */
  public readonly hasRetiredItems = computed(() => this.items().some((item) => !item.variantId));
  public readonly hasIssues = computed(() => this.rows().some((row) => hasIssues(row.issues)));

  public readonly dirty = computed(() => {
    if (this.settled()) return false;
    const loaded = this.current();
    if (!loaded) return this.isNew() && (this.items().length > 0 || this.customerId() !== '');
    return this.customerId() !== loaded.customerId || !sameItems(this.items(), loaded.items);
  });
  public readonly canSave = computed(
    () =>
      this.isEditing() &&
      !this.isSaving() &&
      this.customerId() !== '' &&
      this.items().length > 0 &&
      !this.hasRetiredItems() &&
      !this.hasIssues() &&
      (this.isNew() || this.dirty()),
  );
  /** Statuses can only change from the saved order, so they wait for what is being edited to be saved or dropped. */
  public readonly canChangeStatus = computed(
    () => !this.isNew() && !this.isEditing() && !this.isChangingStatus() && !this.hasRetiredItems() && this.nextStatuses().length > 0,
  );
  public readonly nextStatuses = computed(() => {
    const loaded = this.current();
    return loaded ? nextStatuses(loaded.status) : [];
  });

  public readonly selectedCustomer = computed(() => (this.customers.value() ?? []).find((customer) => customer.id === this.customerId()) ?? null);
  public readonly customerName = computed(() => {
    const customer = this.selectedCustomer();
    if (customer) return `${customer.firstName} ${customer.lastName}`;
    const details = this.current()?.shipping?.details;
    return details ? `${details.firstName} ${details.lastName}` : '—';
  });
  public readonly customerEmail = computed(() => this.selectedCustomer()?.email ?? this.current()?.shipping?.details.email ?? '');
  /** The customers to choose from, plus the order's own customer when they were removed from the list since. */
  public readonly customerOptions = computed(() => {
    const options = (this.customers.value() ?? []).map((customer) => ({ id: customer.id, label: `${customer.firstName} ${customer.lastName}` }));
    const own = this.current()?.customerId;
    if (own && !options.some((option) => option.id === own)) {
      options.push({ id: own, label: this.customerName() });
    }
    return options;
  });
  public readonly createdByLabel = computed(() => this.actorLabel(this.current()?.createdBy));
  public readonly updatedByLabel = computed(() => this.actorLabel(this.current()?.updatedBy));

  constructor() {
    // An id that does not exist (deleted by someone else, or a stale link): say so and go back to the list.
    effect(() => {
      if (this.id() && this.order.status() === 'resolved' && this.order.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/orders']);
      }
    });

    effect(() => {
      const loaded = this.current();
      if (loaded) {
        this.resetDraft(loaded.customerId, loaded.items);
      }
    });
  }

  public startEditing(): void {
    this.isEditing.set(true);
  }

  /** Drops what was edited. For a new order that means leaving it. */
  public cancelEditing(): void {
    const loaded = this.current();
    if (loaded) {
      this.resetDraft(loaded.customerId, loaded.items);
      this.isEditing.set(false);
      return;
    }
    this.settled.set(true);
    void this.router.navigate(['/backoffice/orders']);
  }

  public addItem(option: ProductVariantOption): void {
    if (this.itemsLocked() || this.items().some((item) => item.variantId === option.variantId)) {
      return;
    }
    const base = {
      variantId: option.variantId,
      name: option.name,
      sku: option.sku,
      image: option.image,
      quantity: 1,
      price: option.price,
      discount: option.discount,
      tax: option.tax,
    };
    this.items.update((items) => [...items, { ...base, total: calculateItemTotal(base) }]);
  }

  /** The value is kept as typed, so a mistake is shown instead of silently corrected; saving waits until it is fixed. */
  public setItemField(index: number, field: EditableItemField, value: number): void {
    if (this.itemsLocked()) {
      return;
    }
    this.items.update((items) =>
      items.map((item, position) => {
        if (position !== index) {
          return item;
        }
        const next = { ...item, [field]: Number.isFinite(value) ? value : 0 };
        return { ...next, total: calculateItemTotal(next) };
      }),
    );
  }

  public removeItem(index: number): void {
    if (this.itemsLocked()) {
      return;
    }
    this.items.update((items) => items.filter((_, position) => position !== index));
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const loaded = this.current();
    const input: OrderInput = {
      id: this.id(),
      customerId: this.customerId(),
      status: loaded?.status ?? this.initialStatus(),
      items: this.items(),
      ...this.totals(),
    };
    this.isSaving.set(true);
    this.orders
      .save(input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.order.saved');
          if (this.id()) {
            this.isEditing.set(false);
            this.order.reload();
          } else {
            this.settled.set(true);
            void this.router.navigate(['/backoffice/order', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }

  /** Moves the saved order to another status, with its articles and customer as they are. */
  public changeStatus(target: OrderStatus): void {
    const loaded = this.current();
    if (!loaded || !this.canChangeStatus() || !canMoveTo(loaded.status, target) || target === loaded.status) {
      return;
    }
    this.isChangingStatus.set(true);
    this.orders
      .save({
        id: loaded.id,
        customerId: loaded.customerId,
        status: target,
        items: loaded.items,
        ...calculateOrderTotals(loaded.items),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isChangingStatus.set(false);
          this.notifications.success('backoffice.order.status_changed');
          this.order.reload();
        },
        error: () => this.isChangingStatus.set(false),
      });
  }

  private resetDraft(customerId: string, items: OrderItem[]): void {
    this.customerId.set(customerId);
    this.items.set(items);
    this.settled.set(false);
  }

  private actorLabel(actor: string | undefined): string {
    if (!actor) return '—';
    return actor === 'storefront' ? this.transloco.translate('backoffice.order.origin_storefront') : actor;
  }
}
