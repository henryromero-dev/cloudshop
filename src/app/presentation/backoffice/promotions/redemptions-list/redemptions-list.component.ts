import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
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

const roundCents = (sum: number): number => Math.round(sum * 100) / 100;
const initialOf = (name: string | null): string => (name ?? '').trim().charAt(0).toUpperCase();

@Component({
  selector: 'cs-redemptions-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatAutocompleteModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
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

  private syncedRouteCodeId = '';

  public readonly lang = inject(LanguageService).active;
  public readonly statusOptions = STATUS_FILTERS;
  public readonly promoCodeId = input<string>();

  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly selectedPromoterId = signal('');
  public readonly selectedPromoCodeId = signal('');
  public readonly codeQuery = signal('');
  public readonly selectedStatus = signal<RedemptionStatus | ''>('');
  public readonly payoutsPage = signal(1);
  public readonly payoutsPageSize = signal(10);
  public readonly isMutating = signal(false);

  public readonly promoters = safeResource({
    stream: () => this.repository.listPromoters({ page: 1, pageSize: 100 }),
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
      pageSize: this.payoutsPageSize(),
      promoterId: this.selectedPromoterId() || undefined,
    }),
    stream: ({ params }) => this.repository.listPayouts(params),
  });

  public readonly promoterOptions = computed(() => this.promoters.value()?.items ?? []);
  public readonly promoCodeOptions = computed(() => this.promoCodes.value()?.items ?? []);
  public readonly filteredPromoCodes = computed(() => {
    const promoterId = this.selectedPromoterId();
    const query = this.codeQuery().trim().toUpperCase();
    return this.promoCodeOptions().filter((item) => {
      if (promoterId && item.promoterId !== promoterId) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.code.toUpperCase().includes(query) ||
        (item.promoterName ?? '').toUpperCase().includes(query) ||
        (item.description ?? '').toUpperCase().includes(query)
      );
    });
  });

  public readonly selectedPromoter = computed(() => {
    const id = this.selectedPromoterId();
    return id ? (this.promoterOptions().find((item) => item.id === id) ?? null) : null;
  });

  public readonly kpis = computed(() => {
    const selected = this.selectedPromoter();
    const list = selected ? [selected] : this.promoterOptions();
    return {
      pending: roundCents(list.reduce((acc, item) => acc + item.stats.pendingAmount, 0)),
      approved: roundCents(list.reduce((acc, item) => acc + item.stats.approvedAmount, 0)),
      paid: roundCents(list.reduce((acc, item) => acc + item.stats.paidAmount, 0)),
      redemptions: list.reduce((acc, item) => acc + item.stats.totalRedemptions, 0),
    };
  });

  public readonly hasCodeFilter = computed(() => Boolean(this.codeQuery() || this.selectedPromoCodeId()));
  public readonly hasActiveFilters = computed(
    () => Boolean(this.selectedPromoterId() || this.selectedPromoCodeId() || this.selectedStatus()),
  );

  public readonly rows = computed(() =>
    (this.redemptions.value()?.items ?? []).map((item) => {
      const canSettle = Boolean(item.promoterId) && item.status === RedemptionStatus.Approved;
      const canApprove = item.status === RedemptionStatus.Pending;
      const canCancel = item.status === RedemptionStatus.Pending || item.status === RedemptionStatus.Approved;
      return {
        item,
        initial: initialOf(item.promoterName),
        badgeClass: redemptionStatusBadgeClass(item.status),
        isCancelled: item.status === RedemptionStatus.Cancelled,
        canSettle,
        canApprove,
        canCancel,
        hasActions: canSettle || canApprove || canCancel,
      };
    }),
  );
  public readonly total = computed(() => this.redemptions.value()?.total ?? 0);
  public readonly payoutRows = computed(() =>
    (this.payouts.value()?.items ?? []).map((item) => ({
      item,
      initial: initialOf(item.promoterName),
    })),
  );
  public readonly payoutsTotal = computed(() => this.payouts.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.redemptions.isLoading() || this.isMutating());

  constructor() {
    effect(() => {
      const codeId = this.promoCodeId();
      if (!codeId || codeId === this.syncedRouteCodeId) {
        return;
      }
      this.selectedPromoCodeId.set(codeId);
      this.page.set(1);
      const match = this.promoCodeOptions().find((item) => item.id === codeId);
      if (match) {
        this.codeQuery.set(match.code);
        this.syncedRouteCodeId = codeId;
      }
    });
  }

  public setPromoterFilter(promoterId: string): void {
    this.selectedPromoterId.set(promoterId);
    const activeCodeId = this.selectedPromoCodeId();
    if (promoterId && activeCodeId) {
      const activeCode = this.promoCodeOptions().find((item) => item.id === activeCodeId);
      if (activeCode && activeCode.promoterId !== promoterId) {
        this.selectedPromoCodeId.set('');
        this.codeQuery.set('');
      }
    }
    this.page.set(1);
    this.payoutsPage.set(1);
  }

  public onCodeInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.codeQuery.set(value);
    if (!value.trim() && this.selectedPromoCodeId()) {
      this.selectedPromoCodeId.set('');
      this.page.set(1);
    }
  }

  public selectPromoCode(codeValue: string): void {
    const match = this.promoCodeOptions().find((item) => item.code === codeValue);
    if (!match) {
      return;
    }
    this.selectedPromoCodeId.set(match.id);
    this.codeQuery.set(match.code);
    this.page.set(1);
  }

  public syncCodeInput(): void {
    const query = this.codeQuery().trim().toUpperCase();
    if (!query) {
      this.codeQuery.set('');
      if (this.selectedPromoCodeId()) {
        this.selectedPromoCodeId.set('');
        this.page.set(1);
      }
      return;
    }
    const exact = this.filteredPromoCodes().find((item) => item.code.toUpperCase() === query);
    if (exact) {
      if (this.selectedPromoCodeId() !== exact.id) {
        this.selectedPromoCodeId.set(exact.id);
        this.page.set(1);
      }
      this.codeQuery.set(exact.code);
      return;
    }
    const current = this.promoCodeOptions().find((item) => item.id === this.selectedPromoCodeId());
    this.codeQuery.set(current?.code ?? '');
  }

  public clearPromoCode(): void {
    this.selectedPromoCodeId.set('');
    this.codeQuery.set('');
    this.page.set(1);
  }

  public setStatusFilter(status: RedemptionStatus | ''): void {
    this.selectedStatus.set(status);
    this.page.set(1);
  }

  public clearFilters(): void {
    this.selectedPromoterId.set('');
    this.selectedPromoCodeId.set('');
    this.codeQuery.set('');
    this.selectedStatus.set('');
    this.page.set(1);
    this.payoutsPage.set(1);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public changePayoutsPageSize(size: number): void {
    this.payoutsPageSize.set(size);
    this.payoutsPage.set(1);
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
          this.promoters.reload();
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
          this.promoters.reload();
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
          this.promoters.reload();
          this.redemptions.reload();
        },
        error: () => this.isMutating.set(false),
      });
  }
}
