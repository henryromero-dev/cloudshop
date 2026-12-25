import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import {
  PromoRedemption,
  RedemptionStatus,
  redemptionStatusBadgeClass,
} from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import {
  PromoterSettlementDialogComponent,
  PromoterSettlementDialogData,
} from '../promoter-settlement-dialog/promoter-settlement-dialog.component';

const STATUS_FILTERS: readonly (RedemptionStatus | '')[] = [
  '',
  RedemptionStatus.Pending,
  RedemptionStatus.Approved,
  RedemptionStatus.Paid,
  RedemptionStatus.Cancelled,
  RedemptionStatus.None,
];

@Component({
  selector: 'cs-redemptions-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    TranslocoPipe,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    PaginationComponent,
    LoadingOverlayComponent,
  ],
  templateUrl: './redemptions-list.component.html',
  styleUrl: './redemptions-list.component.scss',
})
export class RedemptionsListComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly dialog = inject(MatDialog);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly statusOptions = STATUS_FILTERS;
  public readonly promoCodeId = input<string>();

  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly selectedPromoterId = signal('');
  public readonly selectedPromoCodeId = signal('');
  public readonly selectedStatus = signal<RedemptionStatus | ''>('');
  public readonly payoutsPage = signal(1);
  public readonly isMutating = signal(false);

  public readonly promoters = safeResource({
    stream: () => this.repository.listAllPromoters(),
  });
  public readonly promoCodes = safeResource({
    stream: () => this.repository.listPromoCodes({ page: 1, pageSize: 100 }),
  });
  public readonly redemptions = safeResource({
    params: () => ({
      page: this.page(),
      pageSize: this.pageSize(),
      promoterId: this.selectedPromoterId() || undefined,
      promoCodeId: this.selectedPromoCodeId() || undefined,
      status: this.selectedStatus() || undefined,
    }),
    stream: ({ params }) => this.repository.listRedemptions(params),
  });
  public readonly payouts = safeResource({
    params: () => ({
      page: this.payoutsPage(),
      pageSize: 10,
      promoterId: this.selectedPromoterId() || undefined,
    }),
    stream: ({ params }) => this.repository.listPayouts(params),
  });

  public readonly promoterOptions = computed(() => this.promoters.value() ?? []);
  public readonly promoCodeOptions = computed(() => this.promoCodes.value()?.items ?? []);
  public readonly rows = computed(() =>
    (this.redemptions.value()?.items ?? []).map((item) => ({
      item,
      badgeClass: redemptionStatusBadgeClass(item.status),
      canApprove: item.status === RedemptionStatus.Pending,
      canCancel: item.status === RedemptionStatus.Pending || item.status === RedemptionStatus.Approved,
    })),
  );
  public readonly total = computed(() => this.redemptions.value()?.total ?? 0);
  public readonly payoutRows = computed(() => this.payouts.value()?.items ?? []);
  public readonly payoutsTotal = computed(() => this.payouts.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.redemptions.isLoading() || this.isMutating());

  constructor() {
    effect(() => {
      const codeId = this.promoCodeId();
      if (codeId) {
        this.selectedPromoCodeId.set(codeId);
        this.page.set(1);
      }
    });
  }

  public setPromoterFilter(promoterId: string): void {
    this.selectedPromoterId.set(promoterId);
    this.page.set(1);
    this.payoutsPage.set(1);
  }

  public setPromoCodeFilter(promoCodeId: string): void {
    this.selectedPromoCodeId.set(promoCodeId);
    this.page.set(1);
  }

  public setStatusFilter(status: RedemptionStatus | ''): void {
    this.selectedStatus.set(status);
    this.page.set(1);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public openSettlement(promoterId: string, promoterName: string | null): void {
    this.dialog
      .open<PromoterSettlementDialogComponent, PromoterSettlementDialogData, boolean>(
        PromoterSettlementDialogComponent,
        {
          data: { promoterId, promoterName },
          maxWidth: '94vw',
        },
      )
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((paid) => {
        if (paid) {
          this.redemptions.reload();
          this.payouts.reload();
        }
      });
  }

  public approve(redemption: PromoRedemption): void {
    this.isMutating.set(true);
    this.repository
      .approveRedemption(redemption.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isMutating.set(false);
          this.notifications.success('backoffice.redemptions.approved');
          this.redemptions.reload();
        },
        error: () => this.isMutating.set(false),
      });
  }

  public cancel(redemption: PromoRedemption): void {
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.redemptions.cancel_title',
        messageKey: 'backoffice.redemptions.cancel_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isMutating.set(true);
          return this.repository.cancelRedemption(redemption.id, 'cancelled_by_admin');
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isMutating.set(false);
          this.notifications.success('backoffice.redemptions.cancelled');
          this.redemptions.reload();
        },
        error: () => this.isMutating.set(false),
      });
  }
}
