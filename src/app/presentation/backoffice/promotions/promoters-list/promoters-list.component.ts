import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { PromoterSummary } from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';

@Component({
  selector: 'cs-promoters-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    RouterLink,
    TranslocoPipe,
    LocalizedCurrencyPipe,
    PaginationComponent,
    LoadingOverlayComponent,
  ],
  templateUrl: './promoters-list.component.html',
})
export class PromotersListComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly router = inject(Router);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly isDeleting = signal(false);

  public readonly promoters = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize() }),
    stream: ({ params }) => this.repository.listPromoters(params),
  });

  public readonly rows = computed(() => this.promoters.value()?.items ?? []);
  public readonly total = computed(() => this.promoters.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.promoters.isLoading() || this.isDeleting());

  public edit(promoter: PromoterSummary): void {
    void this.router.navigate(['/backoffice/promoter', promoter.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public remove(promoter: PromoterSummary): void {
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.promoters.delete_title',
        messageKey: 'backoffice.promoters.delete_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isDeleting.set(true);
          return this.repository.deletePromoter(promoter.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.notifications.success('backoffice.promoters.deleted');
          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((value) => value - 1);
          } else {
            this.promoters.reload();
          }
        },
        error: () => this.isDeleting.set(false),
      });
  }
}
