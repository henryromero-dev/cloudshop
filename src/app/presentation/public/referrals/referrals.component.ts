import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import {
  PromoDiscountType,
  RedemptionStatus,
  redemptionStatusBadgeClass,
} from '../../../core/model/promotion.model';
import { PromotionRepository } from '../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';

const FILTER_STATUSES: readonly (RedemptionStatus | 'all')[] = [
  'all',
  RedemptionStatus.Pending,
  RedemptionStatus.Approved,
  RedemptionStatus.Paid,
  RedemptionStatus.Cancelled,
];

@Component({
  selector: 'cs-referrals',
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
    LoadingOverlayComponent,
    PaginationComponent,
  ],
  templateUrl: './referrals.component.html',
  styleUrl: './referrals.component.scss',
})
export class ReferralsComponent {
  private readonly promotions = inject(PromotionRepository);
  private readonly document = inject(DOCUMENT);
  private readonly notifications = inject(NotificationService);

  public readonly lang = inject(LanguageService).active;
  public readonly statusOptions = FILTER_STATUSES;
  public readonly selectedStatus = signal<RedemptionStatus | 'all'>('all');
  public readonly redemptionsPage = signal(1);
  public readonly redemptionsPageSize = signal(10);
  public readonly payoutsPage = signal(1);
  public readonly payoutsPageSize = signal(10);

  public readonly dashboardResource = safeResource({
    stream: () => this.promotions.getMyReferralDashboard(),
  });
  public readonly dashboard = computed(() => this.dashboardResource.value() ?? null);

  public readonly redemptionsResource = safeResource({
    params: () => {
      if (!this.dashboard()) {
        return undefined;
      }
      const status = this.selectedStatus();
      return {
        page: this.redemptionsPage(),
        pageSize: this.redemptionsPageSize(),
        status: status === 'all' ? undefined : status,
      };
    },
    stream: ({ params }) => this.promotions.listMyReferralRedemptions(params),
  });

  public readonly payoutsResource = safeResource({
    params: () =>
      this.dashboard()
        ? { page: this.payoutsPage(), pageSize: this.payoutsPageSize() }
        : undefined,
    stream: ({ params }) => this.promotions.listMyReferralPayouts(params),
  });

  public readonly isBusy = computed(
    () =>
      this.dashboardResource.isLoading() ||
      this.redemptionsResource.isLoading() ||
      this.payoutsResource.isLoading(),
  );

  public readonly codeCards = computed(() => {
    const data = this.dashboard();
    if (!data) {
      return [];
    }
    const origin = this.document.defaultView?.location?.origin ?? '';
    return data.codes.map((item) => ({
      ...item,
      isPercent: item.discountType === PromoDiscountType.Percentage,
      shareUrl: origin ? `${origin}/shop?ref=${encodeURIComponent(item.code)}` : `/shop?ref=${encodeURIComponent(item.code)}`,
    }));
  });

  public readonly redemptionRows = computed(() =>
    (this.redemptionsResource.value()?.items ?? []).map((item) => ({
      ...item,
      badgeClass: redemptionStatusBadgeClass(item.status),
    })),
  );
  public readonly redemptionsTotal = computed(() => this.redemptionsResource.value()?.total ?? 0);
  public readonly payoutRows = computed(() => this.payoutsResource.value()?.items ?? []);
  public readonly payoutsTotal = computed(() => this.payoutsResource.value()?.total ?? 0);

  public setStatusFilter(status: RedemptionStatus | 'all'): void {
    this.selectedStatus.set(status);
    this.redemptionsPage.set(1);
  }

  public changeRedemptionsPageSize(size: number): void {
    this.redemptionsPageSize.set(size);
    this.redemptionsPage.set(1);
  }

  public changePayoutsPageSize(size: number): void {
    this.payoutsPageSize.set(size);
    this.payoutsPage.set(1);
  }

  public copyText(value: string, messageKey: string): void {
    void this.document.defaultView?.navigator.clipboard
      ?.writeText(value)
      .then(() => this.notifications.success(messageKey))
      .catch(() => undefined);
  }
}
