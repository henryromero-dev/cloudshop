import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Stars that show a rating, filled in proportion (4.3 fills four stars and a third of the fifth). Says its value to
 * screen readers instead of reading five characters, and can show how many reviews the rating comes from.
 */
@Component({
  selector: 'cs-star-rating',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe],
  templateUrl: './star-rating.component.html',
  styleUrl: './star-rating.component.scss',
})
export class StarRatingComponent {
  public readonly value = input.required<number>();
  public readonly count = input<number | null>(null);

  public readonly fill = computed(() => `${(Math.min(5, Math.max(0, this.value())) / 5) * 100}%`);
  public readonly rounded = computed(() => Math.round(this.value() * 10) / 10);
}
