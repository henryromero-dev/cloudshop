import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { Category } from '../../../../core/model/catalog.model';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { safeResource } from '../../../../application/safe-resource';

@Component({
  selector: 'cs-categories-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, RouterLink, MatIconModule, TranslocoPipe, PaginationComponent, LoadingOverlayComponent],
  templateUrl: './categories-list.component.html',
})
export class CategoriesListComponent {
  private readonly repository = inject(CategoryRepository);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly isDeleting = signal(false);

  public readonly categories = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize() }),
    stream: ({ params }) => this.repository.list(params),
  });

  public readonly rows = computed(() => this.categories.value()?.items ?? []);
  public readonly total = computed(() => this.categories.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.categories.isLoading() || this.isDeleting());

  public edit(category: Category): void {
    void this.router.navigate(['/backoffice/category', category.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public remove(category: Category): void {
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
          this.isDeleting.set(true);
          return this.repository.delete(category.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.notifications.success('backoffice.categories.deleted');
          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((value) => value - 1);
          } else {
            this.categories.reload();
          }
        },
        error: () => this.isDeleting.set(false),
      });
  }
}
