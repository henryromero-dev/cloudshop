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

  public readonly dashboardResource = safeResource({
    stream: () => this.promotions.getMyReferralDashboard(),
  });
  public readonly dashboard = computed(() => this.dashboardResource.value() ?? null);
  public readonly isBusy = computed(() => this.dashboardResource.isLoading());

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

  public readonly redemptionRows = computed(() => {
    const data = this.dashboard();
    if (!data) {
      return [];
    }
    const filter = this.selectedStatus();
    return data.redemptions
      .filter((item) => filter === 'all' || item.status === filter)
      .map((item) => ({
        ...item,
        badgeClass: redemptionStatusBadgeClass(item.status),
      }));
  });

  public copyText(value: string, messageKey: string): void {
    void this.document.defaultView?.navigator.clipboard
      ?.writeText(value)
      .then(() => this.notifications.success(messageKey))
      .catch(() => undefined);
  }
}
