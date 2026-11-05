import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { Customer } from '../../../../core/model/sales.model';
import { CustomerRepository } from '../../../../core/ports/customer.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { safeResource } from '../../../../application/safe-resource';

@Component({
  selector: 'cs-customers-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, RouterLink, MatIconModule, TranslocoPipe, PaginationComponent, LoadingOverlayComponent],
  templateUrl: './customers-list.component.html',
})
export class CustomersListComponent {
  private readonly repository = inject(CustomerRepository);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly isDeleting = signal(false);

  public readonly customers = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize() }),
    stream: ({ params }) => this.repository.list(params),
  });

  public readonly rows = computed(() => this.customers.value()?.items ?? []);
  public readonly total = computed(() => this.customers.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.customers.isLoading() || this.isDeleting());

  public edit(customer: Customer): void {
    void this.router.navigate(['/backoffice/customer', customer.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public remove(customer: Customer): void {
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.customers.delete_title',
        messageKey: 'backoffice.customers.delete_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isDeleting.set(true);
          return this.repository.delete(customer.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.notifications.success('backoffice.customers.deleted');
          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((value) => value - 1);
          } else {
            this.customers.reload();
          }
        },
        error: () => this.isDeleting.set(false),
      });
  }
}
