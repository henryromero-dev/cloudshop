import { DestroyRef, ChangeDetectionStrategy, Component, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../application/state/auth.store';
import { CartStore } from '../../../application/state/cart.store';
import { ContentStore } from '../../../application/state/content.store';
import { ReferralStore } from '../../../application/state/referral.store';
import { CookieBannerComponent } from '../../shared/components/cookie-banner/cookie-banner.component';
import { NotificationService } from '../../shared/services/notification.service';
import { FooterComponent } from '../footer/footer.component';
import { NavbarComponent } from '../navbar/navbar.component';

@Component({
  selector: 'cs-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterOutlet, TranslocoPipe, NavbarComponent, FooterComponent, CookieBannerComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent {
  private readonly auth = inject(AuthStore);
  private readonly content = inject(ContentStore);

  /** The session lives in the browser, so the server never draws the notice: it appears once the page is alive. */
  private readonly alive = signal(false);
  /** Reminds an admin that visitors are not seeing this site right now. */
  public readonly showMaintenanceNotice = computed(
    () => this.alive() && this.content.maintenance() && this.auth.isAdmin(),
  );

  constructor() {
    const route = inject(ActivatedRoute);
    const referral = inject(ReferralStore);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.alive.set(true);
      route.queryParamMap
        .pipe(takeUntilDestroyed(destroyRef))
        .subscribe((params) => referral.captureFromUrl(params.get('ref')));
    });
    const cart = inject(CartStore);
    const notifications = inject(NotificationService);
    // The store drops lines that were retired or sold out: tell the customer instead of letting items vanish silently.
    effect(() => {
      if (cart.adjustments() > 0) {
        untracked(() => notifications.error('public.cart.adjusted'));
      }
    });
  }
}
