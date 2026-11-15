import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { debounceTime, map } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { MAX_ITEM_QUANTITY } from '../../../../core/model/order-item-rules';
import { ProductRepository, ProductVariantOption } from '../../../../core/ports/product.repository';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../../shared/services/language.service';
import { EditableItemField, OrderEditor } from './order-editor';

/** The articles of the order: what is in it, and, while it can still be changed, adding, removing and adjusting lines. */
@Component({
  selector: 'cs-order-items-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    LocalizedCurrencyPipe,
  ],
  templateUrl: './order-items-editor.component.html',
  styleUrl: './order-items-editor.component.scss',
})
export class OrderItemsEditorComponent {
  public readonly editor = inject(OrderEditor);
  private readonly products = inject(ProductRepository);

  public readonly lang = inject(LanguageService).active;
  public readonly maxQuantity = MAX_ITEM_QUANTITY;

  /** Holds what is being typed (a string) or, once an option is picked, that exact variant. */
  public readonly variantSearch = new FormControl<string | ProductVariantOption>('', { nonNullable: true });
  private readonly variantValue = toSignal(this.variantSearch.valueChanges, { initialValue: '' });
  private readonly variantQuery = toSignal(
    this.variantSearch.valueChanges.pipe(
      map((value) => (typeof value === 'string' ? value : '')),
      debounceTime(250),
    ),
    { initialValue: '' },
  );
  public readonly displayVariant = (value: string | ProductVariantOption | null): string =>
    typeof value === 'string' ? value : (value?.name ?? '');

  /** The lines can only be touched while editing an order that is still pending, or a new one. */
  public readonly canEditItems = computed(() => this.editor.isEditing() && !this.editor.itemsLocked());
  /** Products are only looked up when there is somewhere to add them. */
  public readonly variantOptions = safeResource({
    params: () => (this.canEditItems() ? this.variantQuery() : undefined),
    stream: ({ params }) => this.products.listAllVariants(params),
  });
  public readonly selectedOption = computed<ProductVariantOption | null>(() => {
    const value = this.variantValue();
    return typeof value === 'object' ? value : null;
  });

  public add(): void {
    const option = this.selectedOption();
    if (option) {
      this.editor.addItem(option);
      this.variantSearch.reset('');
    }
  }

  public change(index: number, field: EditableItemField, event: Event): void {
    const target = event.target;
    this.editor.setItemField(index, field, target instanceof HTMLInputElement ? target.valueAsNumber : Number.NaN);
  }
}
