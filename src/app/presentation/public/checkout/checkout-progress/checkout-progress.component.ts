import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

export type CheckoutStepId = 1 | 2 | 3;

export interface CheckoutProgressItem {
  step: CheckoutStepId;
  labelKey: string;
  done: boolean;
  active: boolean;
  reachable: boolean;
}

@Component({
  selector: 'cs-checkout-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatIconModule, TranslocoPipe],
  templateUrl: './checkout-progress.component.html',
  styleUrl: './checkout-progress.component.scss',
})
export class CheckoutProgressComponent {
  public readonly steps = input.required<readonly CheckoutProgressItem[]>();
  public readonly selectStep = output<CheckoutStepId>();
}
