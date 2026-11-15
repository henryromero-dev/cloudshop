import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { Variant } from '../../../../core/model/catalog.model';
import { finalPrice } from '../../../../core/model/pricing';
import { LocalizedCurrencyPipe } from '../../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../../shared/services/language.service';

interface VariantRow {
  variant: Variant;
  index: number;
  price: number;
  /** Colour and size, which tell variants of a product apart: "Rojo · M". */
  attributes: string;
}

@Component({
  selector: 'cs-variants-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe, LocalizedCurrencyPipe],
  templateUrl: './variants-list.component.html',
  styleUrl: './variants-list.component.scss',
})
export class VariantsListComponent {
  public readonly variants = input.required<Variant[]>();

  public readonly create = output<void>();
  public readonly edit = output<number>();
  public readonly remove = output<number>();

  public readonly lang = inject(LanguageService).active;

  public readonly rows = computed<VariantRow[]>(() =>
    this.variants().map((variant, index) => ({
      variant,
      index,
      price: finalPrice(variant),
      attributes: [variant.color?.name, variant.size?.code].filter(Boolean).join(' · '),
    })),
  );
}
