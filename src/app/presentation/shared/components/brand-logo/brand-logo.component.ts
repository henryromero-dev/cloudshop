import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BrandLogoTone = 'dark' | 'light';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'cs-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  templateUrl: './brand-logo.component.html',
  styleUrl: './brand-logo.component.scss',
})
export class BrandLogoComponent {
  public readonly tone = input<BrandLogoTone>('dark');
  public readonly size = input<BrandLogoSize>('md');

  public readonly classes = computed(
    () => `brand-logo brand-logo--${this.tone()} brand-logo--${this.size()}`,
  );
}
