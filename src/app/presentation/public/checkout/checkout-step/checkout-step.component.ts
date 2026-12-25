import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

export type CheckoutStepState = 'active' | 'done' | 'upcoming';

@Component({
  selector: 'cs-checkout-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe],
  templateUrl: './checkout-step.component.html',
  styleUrl: './checkout-step.component.scss',
})
export class CheckoutStepComponent {
  public readonly number = input.required<number>();
  public readonly state = input.required<CheckoutStepState>();
  public readonly titleKey = input.required<string>();
  public readonly subtitleKey = input<string>();
  public readonly doneLabelKey = input<string>();
  public readonly summary = input<string>('');
  public readonly canOpen = input(false);
  public readonly open = output<void>();
}
