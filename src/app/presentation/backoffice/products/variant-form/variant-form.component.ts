import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Color, Gender, Size, Variant } from '../../../../core/model/catalog.model';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../../shared/utils/form-state';

@Component({
  selector: 'cs-variant-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule, ReactiveFormsModule, TranslocoPipe, ImageUploadComponent, UnsavedChangesDirective],
  templateUrl: './variant-form.component.html',
  styleUrl: './variant-form.component.scss',
})
export class VariantFormComponent {
  private readonly formBuilder = inject(FormBuilder);

  public readonly variant = input<Variant | null>(null);
  public readonly colors = input.required<Color[]>();
  public readonly sizes = input.required<Size[]>();
  public readonly genders = input.required<Gender[]>();

  public readonly saved = output<Variant>();
  public readonly cancelled = output<void>();

  public readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    sku: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{1,64}$/)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    price: [0, [Validators.required, Validators.min(0)]],
    discount: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    tax: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    colorId: [''],
    sizeId: [''],
    genderId: [''],
    active: [true],
  });

  public readonly image = signal('');
  public readonly isEditing = computed(() => this.variant() !== null);

  private readonly formState = trackForm(this.form);
  private readonly active = toSignal(this.form.controls.active.valueChanges, { initialValue: true });
  /** An active variant needs a picture: said as soon as it is active without one, not when Save is pressed. */
  public readonly imageMissing = computed(() => this.active() && !this.image());
  private readonly imageChanged = computed(() => this.image() !== (this.variant()?.image ?? ''));
  public readonly dirty = computed(() => this.formState.dirty() || this.imageChanged());
  public readonly canSave = computed(() => this.formState.valid() && !this.imageMissing() && (!this.isEditing() || this.dirty()));

  constructor() {
    effect(() => {
      const current = this.variant();
      if (current) {
        this.form.reset({
          name: current.name,
          sku: current.sku,
          stock: current.stock,
          price: current.price,
          discount: current.discount,
          tax: current.tax,
          colorId: current.color?.id ?? '',
          sizeId: current.size?.id ?? '',
          genderId: current.gender?.id ?? '',
          active: current.active,
        });
        this.image.set(current.image);
      } else {
        this.form.reset();
        this.image.set('');
      }
    });
  }

  public setImage(value: string): void {
    this.image.set(value);
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const value = this.form.getRawValue();
    const existing = this.variant();
    this.saved.emit({
      id: existing?.id ?? '',
      name: value.name,
      sku: value.sku,
      stock: value.stock,
      price: value.price,
      discount: value.discount,
      tax: value.tax,
      image: this.image(),
      isMain: existing?.isMain ?? false,
      active: value.active,
      zIndex: existing?.zIndex ?? 0,
      loadedStock: existing?.loadedStock,
      color: this.colors().find((item) => item.id === value.colorId) ?? null,
      size: this.sizes().find((item) => item.id === value.sizeId) ?? null,
      gender: this.genders().find((item) => item.id === value.genderId) ?? null,
    });
  }
}
