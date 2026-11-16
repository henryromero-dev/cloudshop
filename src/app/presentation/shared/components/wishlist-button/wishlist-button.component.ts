import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../../application/state/auth.store';
import { WishlistStore } from '../../../../application/state/wishlist.store';

/**
 * The heart that saves a product to the wishlist, or takes it out. For a visitor without an account it leads to the
 * login and comes back to the same page.
 */
@Component({
  selector: 'cs-wishlist-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatIconModule, TranslocoPipe],
  templateUrl: './wishlist-button.component.html',
  styleUrl: './wishlist-button.component.scss',
})
export class WishlistButtonComponent {
  private readonly wishlist = inject(WishlistStore);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  public readonly productId = input.required<string>();
  /** Over a picture (round, light) or next to a button (square, with a border). */
  public readonly look = input<'overlay' | 'outlined'>('overlay');

  public readonly saved = computed(() => this.wishlist.has(this.productId()));

  public toggle(): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.wishlist.toggle(this.productId());
  }
}
