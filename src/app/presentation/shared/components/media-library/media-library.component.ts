import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogClose, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { debounceTime, skip } from 'rxjs';
import { LibraryImage, MediaRepository } from '../../../../core/ports/media.repository';
import { LocalizedDatePipe } from '../../pipes/localized-date.pipe';
import { LanguageService } from '../../services/language.service';
import { ImageUploadComponent } from '../image-upload/image-upload.component';
import { endOfDay, startOfDay } from './day-bounds';

const PAGE_SIZE = 24;
const FILTER_DELAY_MS = 250;

interface Filters {
  q: string;
  from: string;
  to: string;
}

const NO_FILTERS: Filters = { q: '', from: '', to: '' };

@Component({
  selector: 'cs-media-library',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    LocalizedDatePipe,
    ImageUploadComponent,
  ],
  templateUrl: './media-library.component.html',
  styleUrl: './media-library.component.scss',
})
export class MediaLibraryComponent {
  private readonly repository = inject(MediaRepository);
  private readonly dialogRef = inject<MatDialogRef<MediaLibraryComponent, string>>(MatDialogRef);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly lang = inject(LanguageService).active;
  protected readonly filters = signal<Filters>(NO_FILTERS);
  protected readonly images = signal<LibraryImage[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);
  protected readonly hasMore = computed(() => this.images().length < this.total());
  protected readonly hasFilters = computed(() => {
    const { q, from, to } = this.filters();
    return q !== '' || from !== '' || to !== '';
  });

  private page = 0;
  private generation = 0;

  constructor() {
    this.reload();
    toObservable(this.filters)
      .pipe(skip(1), debounceTime(FILTER_DELAY_MS), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload());
  }

  protected setQuery(event: Event): void {
    const q = (event.target as HTMLInputElement).value;
    this.filters.update((current) => ({ ...current, q }));
  }

  protected setFrom(event: Event): void {
    const from = (event.target as HTMLInputElement).value;
    this.filters.update((current) => ({ ...current, from }));
  }

  protected setTo(event: Event): void {
    const to = (event.target as HTMLInputElement).value;
    this.filters.update((current) => ({ ...current, to }));
  }

  protected clearFilters(): void {
    this.filters.set(NO_FILTERS);
  }

  protected loadMore(): void {
    if (this.loading()) {
      return;
    }
    const generation = this.generation;
    const { q, from, to } = this.filters();
    this.loading.set(true);
    this.repository
      .listLibrary({ page: this.page + 1, pageSize: PAGE_SIZE }, { q: q.trim(), from: startOfDay(from), to: endOfDay(to) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (generation !== this.generation) {
            return;
          }
          this.page = result.page;
          this.total.set(result.total);
          this.images.update((current) => {
            const known = new Set(current.map((image) => image.url));
            return [...current, ...result.items.filter((image) => !known.has(image.url))];
          });
          this.loading.set(false);
          this.loaded.set(true);
        },
        error: () => {
          if (generation === this.generation) {
            this.loading.set(false);
            this.loaded.set(true);
          }
        },
      });
  }

  protected choose(url: string): void {
    this.dialogRef.close(url);
  }

  private reload(): void {
    this.generation += 1;
    this.page = 0;
    this.images.set([]);
    this.total.set(0);
    this.loaded.set(false);
    this.loading.set(false);
    this.loadMore();
  }
}
