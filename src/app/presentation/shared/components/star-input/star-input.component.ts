import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { STAR_VALUES } from '../../../../core/model/review.model';

let nextId = 0;

/**
 * Picks a rating from one to five stars. Real radio buttons underneath, so the arrow keys, focus and screen readers
 * work as they do in any group; the stars up to the chosen one are filled.
 */
@Component({
  selector: 'cs-star-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TranslocoPipe],
  templateUrl: './star-input.component.html',
  styleUrl: './star-input.component.scss',
})
export class StarInputComponent {
  public readonly value = model(0);

  public readonly stars = STAR_VALUES;
  public readonly name = `stars-${nextId++}`;

  public choose(star: number): void {
    this.value.set(star);
  }
}
