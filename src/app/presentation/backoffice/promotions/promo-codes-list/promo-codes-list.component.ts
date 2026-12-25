import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EMPTY, switchMap } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import { PromoCode, PromoDiscountType } from '../../../../core/model/promotion.model';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { ConfirmDialogService } from '../../../shared/services/confirm-dialog.service';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';

@Component({
  selector: 'cs-promo-codes-list',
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
  templateUrl: './promo-codes-list.component.html',
  styleUrl: './promo-codes-list.component.scss',
})
export class PromoCodesListComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  public readonly lang = inject(LanguageService).active;
  public readonly page = signal(1);
  public readonly pageSize = signal(10);
  public readonly isDeleting = signal(false);

  public readonly promoCodes = safeResource({
    params: () => ({ page: this.page(), pageSize: this.pageSize() }),
    stream: ({ params }) => this.repository.listPromoCodes(params),
  });

  public readonly rows = computed(() =>
    (this.promoCodes.value()?.items ?? []).map((item) => ({
      item,
      isPercent: item.discountType === PromoDiscountType.Percentage,
      usesLabel: item.maxUses ? `${item.usesCount} / ${item.maxUses}` : String(item.usesCount),
    })),
  );
  public readonly total = computed(() => this.promoCodes.value()?.total ?? 0);
  public readonly isBusy = computed(() => this.promoCodes.isLoading() || this.isDeleting());

  public copyCode(code: string): void {
    void this.document.defaultView?.navigator.clipboard
      ?.writeText(code)
      .then(() => this.notifications.success('public.referrals.code_copied'))
      .catch(() => undefined);
  }

  public copyLink(code: string): void {
    const origin = this.document.defaultView?.location?.origin ?? '';
    const url = origin
      ? `${origin}/shop?ref=${encodeURIComponent(code)}`
      : `/shop?ref=${encodeURIComponent(code)}`;
    void this.document.defaultView?.navigator.clipboard
      ?.writeText(url)
      .then(() => this.notifications.success('public.referrals.link_copied'))
      .catch(() => undefined);
  }

  public edit(code: PromoCode): void {
    void this.router.navigate(['/backoffice/promo-code', code.id]);
  }

  public changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  public remove(code: PromoCode): void {
    this.confirmDialog
      .confirm({
        titleKey: 'backoffice.promo_codes.delete_title',
        messageKey: 'backoffice.promo_codes.delete_message',
      })
      .pipe(
        switchMap((confirmed) => {
          if (!confirmed) {
            return EMPTY;
          }
          this.isDeleting.set(true);
          return this.repository.deletePromoCode(code.id);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.isDeleting.set(false);
          this.notifications.success('backoffice.promo_codes.deleted');
          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((value) => value - 1);
          } else {
            this.promoCodes.reload();
          }
        },
        error: () => this.isDeleting.set(false),
      });
  }
}
