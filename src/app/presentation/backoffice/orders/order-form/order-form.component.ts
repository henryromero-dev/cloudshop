import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { debounceTime, map, of } from 'rxjs';
import { calculateItemTotal, calculateOrderTotals } from '../../../../core/model/pricing';
import { OrderInput, OrderItem, OrderStatus } from '../../../../core/model/sales.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { OrderRepository } from '../../../../core/ports/order.repository';
import { ProductRepository, ProductVariantOption } from '../../../../core/ports/product.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { saveBlob } from '../../../shared/utils/save-blob';
import { ORDER_STATUS_BADGE } from '../../../shared/utils/order-status-badge';
import { LocalizedBolivaresPipe } from '../../../shared/pipes/localized-bolivares.pipe';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { TranslocoService } from '@jsverse/transloco';
import { safeResource } from '../../../../application/safe-resource';

type EditableItemField = 'discount' | 'tax' | 'quantity';

interface ItemRow {
  item: OrderItem;
  index: number;
  total: number;
}

@Component({
  selector: 'cs-order-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatSelectModule,
    ReactiveFormsModule,
    
    RouterLink,
    MatIconModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    LocalizedCurrencyPipe,
    LocalizedBolivaresPipe,
    LocalizedDatePipe,
  ],
  templateUrl: './order-form.component.html',
  styleUrl: './order-form.component.scss',
})
export class OrderFormComponent {
  private readonly orders = inject(OrderRepository);
  private readonly customerRepository = inject(CustomerRepository);
  private readonly productRepository = inject(ProductRepository);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transloco = inject(TranslocoService);

  public readonly id = input<string>();
  public readonly lang = inject(LanguageService).active;
  public readonly statuses = Object.values(OrderStatus);
  /** Happy path shown in the progress tracker; cancelled orders get their own banner. */
  public readonly steps = [OrderStatus.Pending, OrderStatus.Paid, OrderStatus.Shipped, OrderStatus.Delivered];

  public readonly isEditing = linkedSignal(() => !this.id());
  public readonly isSaving = signal(false);
  public readonly customerId = signal<string>('');
  public readonly status = signal<OrderStatus>(OrderStatus.Pending);
  public readonly items = signal<OrderItem[]>([]);
  /** Holds what is being typed (a string) or, once an option is picked, that exact variant. */
  public readonly variantSearch = new FormControl<string | ProductVariantOption>('', { nonNullable: true });
  private readonly variantValue = toSignal(this.variantSearch.valueChanges, { initialValue: '' });
  public readonly variantQuery = toSignal(
    this.variantSearch.valueChanges.pipe(
      map((value) => (typeof value === 'string' ? value : '')),
      debounceTime(250),
    ),
    { initialValue: '' },
  );
  public readonly displayVariant = (value: string | ProductVariantOption | null): string =>
    typeof value === 'string' ? value : (value?.name ?? '');

  public readonly order = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.orders.getById(params) : of(null)),
  });

  public readonly customers = safeResource({ stream: () => this.customerRepository.listAll() });

  public readonly variantOptions = safeResource({
    params: () => this.variantQuery(),
    stream: ({ params }) => this.productRepository.listAllVariants(params),
  });

  public readonly current = computed(() => this.order.value() ?? null);
  public readonly isBusy = computed(() => this.order.isLoading() || this.isSaving());
  public readonly selectedCustomer = computed(
    () => (this.customers.value() ?? []).find((customer) => customer.id === this.customerId()) ?? null,
  );
  public readonly rows = computed<ItemRow[]>(() =>
    this.items().map((item, index) => ({ item, index, total: calculateItemTotal(item) })),
  );
  public readonly totals = computed(() => calculateOrderTotals(this.items()));
  public readonly shippingCost = computed(() => this.current()?.shipping?.cost ?? 0);
  public readonly grandTotal = computed(
    () => Math.round((this.totals().total + this.shippingCost()) * 100) / 100,
  );
  public readonly unitCount = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));
  public readonly stepIndex = computed(() => this.steps.indexOf((this.current()?.status ?? OrderStatus.Pending) as (typeof this.steps)[number]));
  public readonly isCancelled = computed(() => this.current()?.status === OrderStatus.Cancelled);
  public readonly isSettled = computed(() => {
    const status = this.current()?.status;
    return status === OrderStatus.Paid || status === OrderStatus.Shipped || status === OrderStatus.Delivered;
  });
  public readonly badgeClass = computed(() => ORDER_STATUS_BADGE[this.current()?.status ?? OrderStatus.Pending]);
  public readonly customerName = computed(() => {
    const customer = this.selectedCustomer();
    if (customer) return `${customer.firstName} ${customer.lastName}`;
    const details = this.current()?.shipping?.details;
    return details ? `${details.firstName} ${details.lastName}` : '—';
  });
  public readonly customerEmail = computed(
    () => this.selectedCustomer()?.email ?? this.current()?.shipping?.details.email ?? '',
  );
  public readonly createdByLabel = computed(() => this.actorLabel(this.current()?.createdBy));
  public readonly updatedByLabel = computed(() => this.actorLabel(this.current()?.updatedBy));
  /** Explains what happens with the stock of a storefront order, since it depends on its status. */
  public readonly stockNoteKey = computed(() => {
    const loaded = this.current();
    if (!loaded?.payment) return null;
    if (loaded.stockReserved) return 'backoffice.order.stock_held';
    return loaded.status === OrderStatus.Pending ? 'backoffice.order.stock_not_taken' : null;
  });
  public readonly canSave = computed(
    () => !!this.customerId() && this.items().length > 0 && !this.hasRetiredItems(),
  );
  public readonly selectedOption = computed<ProductVariantOption | null>(() => {
    const value = this.variantValue();
    return typeof value === 'object' ? value : null;
  });
  /** The customers to choose from, plus the order's own customer when they were removed from the list since. */
  public readonly customerOptions = computed(() => {
    const options = (this.customers.value() ?? []).map((customer) => ({
      id: customer.id,
      label: `${customer.firstName} ${customer.lastName}`,
    }));
    const own = this.current()?.customerId;
    if (own && !options.some((option) => option.id === own)) {
      options.push({ id: own, label: this.customerName() });
    }
    return options;
  });
  /** Lines of a product that was removed cannot be saved again: the admin has to take them off first. */
  public readonly hasRetiredItems = computed(() => this.items().some((item) => !item.variantId));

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
        this.customerId.set(loaded.customerId);
        this.status.set(loaded.status);
        this.items.set(loaded.items);
      }
    });
  }

  private actorLabel(actor: string | undefined): string {
    if (!actor) return '—';
    return actor === 'storefront' ? this.transloco.translate('backoffice.order.origin_storefront') : actor;
  }

  public downloadPdf(): void {
    const order = this.current();
    if (order) {
      this.orders.downloadPdf(order.id).subscribe((pdf) => saveBlob(pdf, `${order.number}.pdf`));
    }
  }

  public addItem(): void {
    const option = this.selectedOption();
    if (!option || this.items().some((item) => item.variantId === option.variantId)) {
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
    this.variantSearch.reset('');
  }

  public updateItem(index: number, field: EditableItemField, event: Event): void {
    const raw = Number((event.target as HTMLInputElement).value);
    const value = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    this.items.update((items) =>
      items.map((item, position) => {
        if (position !== index) {
          return item;
        }
        const next = { ...item, [field]: field === 'quantity' ? Math.floor(value) : Math.min(100, value) };
        return { ...next, total: calculateItemTotal(next) };
      }),
    );
  }

  public removeItem(index: number): void {
    this.items.update((items) => items.filter((_, position) => position !== index));
  }

  public cancelEdit(): void {
    const loaded = this.current();
    if (loaded) {
      this.customerId.set(loaded.customerId);
      this.status.set(loaded.status);
      this.items.set(loaded.items);
      this.isEditing.set(false);
    } else {
      void this.router.navigate(['/backoffice/orders']);
    }
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const input: OrderInput = {
      id: this.id(),
      customerId: this.customerId(),
      status: this.status(),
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
            void this.router.navigate(['/backoffice/order', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }
}
