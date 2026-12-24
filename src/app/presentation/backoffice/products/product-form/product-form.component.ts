import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, of, switchMap } from 'rxjs';
import { ProductInput, Variant } from '../../../../core/model/catalog.model';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { ProductRepository } from '../../../../core/ports/product.repository';
import { ReferenceDataRepository } from '../../../../core/ports/reference-data.repository';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../../shared/utils/form-state';
import { PRODUCT_ISSUE_KEYS, ProductIssue, productIssues } from '../../../../core/model/product-rules';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProductSummaryCardComponent } from '../product-summary-card/product-summary-card.component';
import { VariantFormComponent } from '../variant-form/variant-form.component';
import { VariantsListComponent } from '../variants-list/variants-list.component';
import { safeResource } from '../../../../application/safe-resource';

const NEW_VARIANT_INDEX = -1;

/** Shipping is charged by weight, so only a product that ships free may go without one. */
const weightValidators = (freeShipping: boolean) => [Validators.required, Validators.min(freeShipping ? 0 : 0.001)];

interface VariantEditor {
  index: number;
  variant: Variant | null;
}

const sameList = (a: readonly string[], b: readonly string[]): boolean => {
  const sorted = [...b].sort();
  return a.length === b.length && [...a].sort().every((value, index) => value === sorted[index]);
};

/** Variants are compared by what they hold, since an edited one is a new object. */
const sameVariants = (a: readonly Variant[], b: readonly Variant[]): boolean =>
  a.length === b.length && a.every((variant, index) => variant === b[index] || JSON.stringify(variant) === JSON.stringify(b[index]));

@Component({
  selector: 'cs-product-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule, MatSlideToggleModule, UnsavedChangesDirective,
    ReactiveFormsModule,
    RouterLink,
    TranslocoPipe,
    ImageUploadComponent,
    LoadingOverlayComponent,
    ProductSummaryCardComponent,
    VariantsListComponent,
    VariantFormComponent,
  ],
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
})
export class ProductFormComponent {
  private readonly repository = inject(ProductRepository);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly referenceData = inject(ReferenceDataRepository);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly id = input<string>();

  public readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    description: [''],
    brand: [''],
    weight: [0, weightValidators(false)],
    freeShipping: [false],
    keywords: [''],
    isNew: [false],
    featured: [false],
    published: [false],
  });

  public readonly mainImage = signal('');
  public readonly categoryIds = signal<string[]>([]);
  public readonly variants = signal<Variant[]>([]);
  public readonly variantEditor = signal<VariantEditor | null>(null);
  public readonly isSaving = signal(false);

  public readonly product = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.repository.getById(params) : of(null)),
  });
  public readonly categories = safeResource({ stream: () => this.categoryRepository.listAll() });
  public readonly colors = safeResource({ stream: () => this.referenceData.listColors() });
  public readonly sizes = safeResource({ stream: () => this.referenceData.listSizes() });
  public readonly genders = safeResource({ stream: () => this.referenceData.listGenders() });

  public readonly current = computed(() => this.product.value() ?? null);
  public readonly isEditing = computed(() => !!this.id());
  public readonly isBusy = computed(() => this.product.isLoading() || this.isSaving());
  public readonly editorVariant = computed(() => this.variantEditor()?.variant ?? null);

  private readonly formState = trackForm(this.form);
  private readonly published = toSignal(this.form.controls.published.valueChanges, { initialValue: false });
  /** Set once the product is saved or deleted and the screen is about to move on, so that is not taken for losing edits. */
  private readonly settled = signal(false);

  /** What stops the product from being saved, shown where it can be fixed instead of when Save is pressed. */
  public readonly issues = computed(() => productIssues({ published: this.published(), variants: this.variants() }));
  public readonly issueKey = (issue: ProductIssue): string => PRODUCT_ISSUE_KEYS[issue];
  private readonly loadedVariants = computed(() => [...(this.current()?.variants ?? [])].sort((a, b) => a.zIndex - b.zIndex));
  /** What is edited outside the form's own fields: the picture, the categories and the variants. */
  private readonly extrasChanged = computed(() => {
    const loaded = this.current();
    return (
      this.mainImage() !== (loaded?.mainImage ?? '') ||
      !sameList(this.categoryIds(), loaded?.categoryIds ?? []) ||
      !sameVariants(this.variants(), this.loadedVariants())
    );
  });
  public readonly hasUnsaved = computed(() => !this.settled() && (this.formState.dirty() || this.extrasChanged()));
  public readonly canSave = computed(
    () => !this.isSaving() && this.formState.valid() && this.issues().length === 0 && (!this.isEditing() || this.hasUnsaved()),
  );

  constructor() {
    const { freeShipping, weight } = this.form.controls;
    freeShipping.valueChanges.pipe(takeUntilDestroyed()).subscribe((free) => {
      weight.setValidators(weightValidators(free));
      weight.updateValueAndValidity();
    });

    // An id that does not exist (deleted by someone else, or a stale link): say so and go back to the list.
    effect(() => {
      if (this.id() && this.product.status() === 'resolved' && this.product.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/products']);
      }
    });

    effect(() => {
      const loaded = this.current();
      if (loaded) {
        this.form.reset({
          name: loaded.name,
          description: loaded.description,
          brand: loaded.brand,
          weight: loaded.weight,
          freeShipping: loaded.freeShipping,
          keywords: loaded.keywords,
          isNew: loaded.isNew,
          featured: loaded.featured,
          published: loaded.published,
        });
        if (weight.invalid) {
          weight.markAsTouched();
        }
        this.mainImage.set(loaded.mainImage);
        this.categoryIds.set(loaded.categoryIds);
        this.variants.set([...loaded.variants].sort((a, b) => a.zIndex - b.zIndex));
      }
    });
  }

  public startVariant(): void {
    this.variantEditor.set({ index: NEW_VARIANT_INDEX, variant: null });
  }

  public editVariant(index: number): void {
    this.variantEditor.set({ index, variant: this.variants()[index] ?? null });
  }

  public cancelVariant(): void {
    this.variantEditor.set(null);
  }

  public saveVariant(variant: Variant): void {
    const editor = this.variantEditor();
    if (!editor) {
      return;
    }
    this.variants.update((items) =>
      editor.index === NEW_VARIANT_INDEX
        ? [...items, variant]
        : items.map((item, position) => (position === editor.index ? variant : item)),
    );
    this.variantEditor.set(null);
  }

  public removeVariant(index: number): void {
    this.variants.update((items) => items.filter((_, position) => position !== index));
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const value = this.form.getRawValue();
    const variants = this.variants();
    const input: ProductInput = {
      id: this.id(),
      ...value,
      mainImage: this.mainImage(),
      categoryIds: this.categoryIds(),
      variants,
    };
    this.isSaving.set(true);
    this.repository
      .save(input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.product.saved');
          if (this.id()) {
            this.product.reload();
          } else {
            this.settled.set(true);
            void this.router.navigate(['/backoffice/product', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }

  public goBack(): void {
    void this.router.navigate(['/backoffice/products']);
  }

  public remove(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.products.delete_title',
        messageKey: 'backoffice.products.delete_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isSaving.set(true);
          return this.repository.delete(id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.products.deleted');
          this.settled.set(true);
          this.goBack();
        },
        error: () => this.isSaving.set(false),
      });
  }
}
