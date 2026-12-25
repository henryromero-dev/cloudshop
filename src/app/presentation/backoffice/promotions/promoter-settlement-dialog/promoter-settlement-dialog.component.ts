import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../../application/safe-resource';
import { PromotionRepository } from '../../../../core/ports/promotion.repository';
import { PromoterSettlementComponent } from '../promoter-settlement/promoter-settlement.component';

export interface PromoterSettlementDialogData {
  promoterId: string;
  promoterName?: string | null;
}

@Component({
  selector: 'cs-promoter-settlement-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    TranslocoPipe,
    PromoterSettlementComponent,
  ],
  templateUrl: './promoter-settlement-dialog.component.html',
  styleUrl: './promoter-settlement-dialog.component.scss',
})
export class PromoterSettlementDialogComponent {
  private readonly repository = inject(PromotionRepository);
  private readonly dialogRef = inject(MatDialogRef<PromoterSettlementDialogComponent, boolean>);
  public readonly data = inject<PromoterSettlementDialogData>(MAT_DIALOG_DATA);

  public readonly promoter = safeResource({
    stream: () => this.repository.getPromoter(this.data.promoterId),
  });
  public readonly current = computed(() => this.promoter.value() ?? null);
  public readonly titleName = computed(() => this.current()?.name ?? this.data.promoterName ?? '');

  public onSettled(): void {
    this.dialogRef.close(true);
  }
}
