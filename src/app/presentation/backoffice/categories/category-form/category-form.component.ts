import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, of, switchMap } from 'rxjs';
import { Category, CategoryInput } from '../../../../core/model/catalog.model';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { ImageUploadComponent } from '../../../shared/components/image-upload/image-upload.component';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../../shared/directives/unsaved-changes.directive';
import { trackForm } from '../../../shared/utils/form-state';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { safeResource } from '../../../../application/safe-resource';

@Component({
  selector: 'cs-category-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatSlideToggleModule, 
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    TranslocoPipe,
    LocalizedDatePipe,
    ImageUploadComponent,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.scss',
})
export class CategoryFormComponent {
  private readonly repository = inject(CategoryRepository);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly id = input<string>();
  public readonly lang = inject(LanguageService).active;

  public readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    code: ['', Validators.required],
    description: [''],
    featured: [false],
    metaTitle: [''],
    metaKeywords: [''],
    metaDescription: [''],
  });

  public readonly image = signal<string | null>(null);
  public readonly isSaving = signal(false);

  public readonly category = safeResource({
    params: () => this.id(),
    stream: ({ params }) => (params ? this.repository.getById(params) : of(null)),
  });

  public readonly isEditing = computed(() => !!this.id());
  public readonly isBusy = computed(() => this.category.isLoading() || this.isSaving());
  public readonly current = computed<Category | null>(() => this.category.value() ?? null);

  private readonly formState = trackForm(this.form);
  /** Set once the record is saved and the screen is about to move to it, so that is not taken for losing edits. */
  private readonly settled = signal(false);
  private readonly imageChanged = computed(() => this.image() !== (this.current()?.image ?? null));
  public readonly hasUnsaved = computed(() => !this.settled() && (this.formState.dirty() || this.imageChanged()));
  public readonly canSave = computed(
    () => !this.isSaving() && this.formState.valid() && (!this.isEditing() || this.formState.dirty() || this.imageChanged()),
  );

  constructor() {
    // An id that does not exist (deleted by someone else, or a stale link): say so and go back to the list.
    effect(() => {
      if (this.id() && this.category.status() === 'resolved' && this.category.value() === null) {
        this.notifications.error('errors.not_found');
        void this.router.navigate(['/backoffice/categories']);
      }
    });

    effect(() => {
      const loaded = this.current();
      if (loaded) {
        this.form.reset({
          name: loaded.name,
          code: loaded.code,
          description: loaded.description,
          featured: loaded.featured,
          metaTitle: loaded.meta.title,
          metaKeywords: loaded.meta.keywords,
          metaDescription: loaded.meta.description,
        });
        this.image.set(loaded.image);
      } else if (!this.id()) {
        this.form.reset();
        this.image.set(null);
      }
    });
  }

  public save(): void {
    if (!this.canSave()) {
      return;
    }
    const value = this.form.getRawValue();
    const input: CategoryInput = {
      id: this.id(),
      name: value.name,
      code: value.code,
      description: value.description,
      featured: value.featured,
      image: this.image(),
      meta: {
        title: value.metaTitle,
        keywords: value.metaKeywords,
        description: value.metaDescription,
      },
    };
    this.isSaving.set(true);
    this.repository
      .save(input)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isSaving.set(false);
          this.notifications.success('backoffice.category.saved');
          if (this.id()) {
            this.category.reload();
          } else {
            this.settled.set(true);
            void this.router.navigate(['/backoffice/category', saved.id]);
          }
        },
        error: () => this.isSaving.set(false),
      });
  }

  public remove(): void {
    const id = this.id();
    if (!id) {
      return;
    }
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.categories.delete_title',
        messageKey: 'backoffice.categories.delete_message',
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
          this.notifications.success('backoffice.categories.deleted');
          this.settled.set(true);
          void this.router.navigate(['/backoffice/categories']);
        },
        error: () => this.isSaving.set(false),
      });
  }
}
