import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { MagazinePage } from '../../../../core/model/magazine.model';
import { MagazineRepository } from '../../../../core/ports/magazine.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { MagazinePageComponent } from '../../../shared/components/magazine-page/magazine-page.component';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { NotificationService } from '../../../shared/services/notification.service';

@Component({
  selector: 'cs-magazine-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    MagazinePageComponent,
  ],
  templateUrl: './magazine-list.component.html',
  styleUrl: './magazine-list.component.scss',
})
export class MagazineListComponent {
  private readonly repository = inject(MagazineRepository);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly isWorking = signal(false);

  private readonly resource = safeResource({ stream: () => this.repository.listAll() });
  public readonly pages = linkedSignal<MagazinePage[]>(() => this.resource.value() ?? []);
  public readonly isBusy = computed(() => this.resource.isLoading() || this.isWorking());

  public create(): void {
    this.isWorking.set(true);
    this.repository
      .create(this.transloco.translate('backoffice.magazine.new_page_title', { number: this.pages().length + 1 }))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.isWorking.set(false);
          void this.router.navigate(['/backoffice/magazine', page.id]);
        },
        error: () => this.isWorking.set(false),
      });
  }

  public edit(page: MagazinePage): void {
    void this.router.navigate(['/backoffice/magazine', page.id]);
  }

  public setPublished(page: MagazinePage, published: boolean): void {
    this.isWorking.set(true);
    this.repository
      .update(page.id, { published })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.isWorking.set(false);
          this.pages.update((list) => list.map((item) => (item.id === saved.id ? { ...item, published: saved.published } : item)));
          this.notifications.success(published ? 'backoffice.magazine.published' : 'backoffice.magazine.unpublished');
        },
        error: () => {
          this.isWorking.set(false);
          this.pages.update((list) => [...list]);
        },
      });
  }

  public remove(page: MagazinePage): void {
    this.confirmDialog
      .confirm({ titleKey: 'backoffice.magazine.delete_title', messageKey: 'backoffice.magazine.delete_message' })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isWorking.set(true);
          return this.repository.delete(page.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isWorking.set(false);
          this.pages.update((list) => list.filter((item) => item.id !== page.id));
          this.notifications.success('backoffice.magazine.deleted');
        },
        error: () => this.isWorking.set(false),
      });
  }
}
