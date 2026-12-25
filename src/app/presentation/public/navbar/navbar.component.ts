import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AuthStore } from '../../../application/state/auth.store';
import { ReferralStore } from '../../../application/state/referral.store';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import {
  CategoriesDrawerComponent,
  CategoriesDrawerData,
} from '../categories-drawer/categories-drawer.component';
import { CartMenuComponent } from '../cart-menu/cart-menu.component';

const MAX_BADGE = 99;

@Component({
  selector: 'cs-navbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    TranslocoPipe,
    BrandLogoComponent,
    CartMenuComponent,
  ],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly categoryRepository = inject(CategoryRepository);
  private readonly dialog = inject(MatDialog);
  private readonly wishlist = inject(WishlistStore);
  private readonly referral = inject(ReferralStore);

  /** Categories are fetched the first time the menu opens, not on every page that draws the navbar. */
  protected readonly categoriesRequested = signal(false);
  protected readonly categoriesResource = safeResource({
    params: () => (this.categoriesRequested() ? true : undefined),
    stream: () => this.categoryRepository.listAll(),
  });
  /** Alphabetical, so the columns read top to bottom. `undefined` while loading or when the request failed. */
  protected readonly categories = computed(() => {
    const list = this.categoriesResource.value();
    return list && [...list].sort((a, b) => a.name.localeCompare(b.name));
  });

  /**
   * The session lives in the browser, so the server always draws the "Log in" button. The signed-in menu replaces it
   * only after the page is alive, which keeps the first browser render identical to the server's.
   */
  protected readonly alive = signal(false);

  constructor() {
    afterNextRender(() => this.alive.set(true));
  }

  public readonly user = computed(() => (this.alive() ? this.auth.user() : null));
  public readonly wishlistCount = this.wishlist.count;
  /** The number on the heart, which stops at 99 so it always fits: "+99" says there are more. */
  public readonly wishlistBadge = computed(() => (this.wishlistCount() > MAX_BADGE ? `+${MAX_BADGE}` : String(this.wishlistCount())));
  public readonly isAdmin = computed(() => this.alive() && this.auth.isAdmin());
  public readonly isPromoter = computed(() => this.alive() && this.referral.isPromoter());
  public readonly initial = computed(() =>
    (this.user()?.displayName ?? '').charAt(0).toUpperCase(),
  );

  /** Phones: the same categories in a panel that slides in from the left. */
  public openCategoriesDrawer(): void {
    this.categoriesRequested.set(true);
    this.dialog.open<CategoriesDrawerComponent, CategoriesDrawerData>(CategoriesDrawerComponent, {
      data: { categories: this.categories },
      position: { top: '0', left: '0' },
      height: '100vh',
      width: '360px',
      maxWidth: '88vw',
      panelClass: 'categories-drawer-panel',
      enterAnimationDuration: 0,
      exitAnimationDuration: 0,
    });
  }

  public logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
