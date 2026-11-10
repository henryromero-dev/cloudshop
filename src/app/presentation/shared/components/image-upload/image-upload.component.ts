import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoPipe } from '@jsverse/transloco';
import { MediaRepository } from '../../../../core/ports/media.repository';
import { MediaLibraryService } from '../../services/media-library.service';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Picks a picture and sends it to the server, which stores it on its own disk.
 * Emits the public url of the stored image, never the file content.
 */
@Component({
  selector: 'cs-image-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslocoPipe],
  templateUrl: './image-upload.component.html',
  styleUrl: './image-upload.component.scss',
})
export class ImageUploadComponent {
  private readonly media = inject(MediaRepository);
  private readonly mediaLibrary = inject(MediaLibraryService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly src = input<string | null>(null);
  public readonly labelKey = input('common.upload_image');
  public readonly showPreview = input(true);
  public readonly headless = input(false);
  public readonly compact = input(false);
  public readonly removable = input(true);
  public readonly library = input(false);

  public readonly imageSelected = output<string>();
  public readonly imageRemoved = output<void>();

  public readonly uploading = signal(false);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  /** Translation key of what is wrong with the picture the user just chose, shown next to the button. */
  protected readonly problem = signal<string | null>(null);

  public open(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected openLibrary(): void {
    this.mediaLibrary
      .pick()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((url) => this.imageSelected.emit(url));
  }

  public onFileChange(event: Event): void {
    const element = event.target as HTMLInputElement;
    const file = element.files?.[0];
    element.value = '';
    if (!file || this.uploading()) {
      return;
    }
    // Checked here too so a wrong file is refused instantly instead of after uploading it all.
    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.problem.set('errors.code.invalid_image');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.problem.set('errors.file_too_large');
      return;
    }
    this.problem.set(null);
    this.uploading.set(true);
    (this.library() ? this.media.uploadToLibrary(file) : this.media.uploadImage(file))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ url }) => {
          this.uploading.set(false);
          this.imageSelected.emit(url);
        },
        error: (error: unknown) => {
          this.uploading.set(false);
          // The global error interceptor also raises a toast; this keeps the reason visible next to the field.
          this.problem.set(typeof error === 'object' && (error as { status?: number })?.status === 413 ? 'errors.file_too_large' : 'errors.code.invalid_image');
        },
      });
  }
}
