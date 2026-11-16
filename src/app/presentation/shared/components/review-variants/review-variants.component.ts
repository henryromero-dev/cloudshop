import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReviewVariant } from '../../../../core/model/review.model';

/**
 * What was bought: the color (with its swatch) and the size of each variant a review is about, like "Negro · M".
 * Nothing when the product had neither.
 */
@Component({
  selector: 'cs-review-variants',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `
    @for (variant of variants(); track $index) {
      <span class="variant">
        @if (variant.colorHex) {
          <span class="variant__swatch" aria-hidden="true" [style.background-color]="variant.colorHex"></span>
        }
        {{ label(variant) }}
      </span>
    }
  `,
  styleUrl: './review-variants.component.scss',
})
export class ReviewVariantsComponent {
  public readonly variants = input.required<ReviewVariant[]>();

  public label(variant: ReviewVariant): string {
    return [variant.color, variant.size].filter(Boolean).join(' · ');
  }
}
