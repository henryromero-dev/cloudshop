import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../application/state/auth.store';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { CartMenuComponent } from '../cart-menu/cart-menu.component';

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

  /**
   * The session lives in the browser, so the server always draws the "Log in" button. The signed-in menu replaces it
   * only after the page is alive, which keeps the first browser render identical to the server's.
   */
  protected readonly alive = signal(false);

  constructor() {
    afterNextRender(() => this.alive.set(true));
  }

  public readonly user = computed(() => (this.alive() ? this.auth.user() : null));
  public readonly isAdmin = computed(() => this.alive() && this.auth.isAdmin());
  public readonly initial = computed(() => (this.user()?.displayName ?? '').charAt(0).toUpperCase());

  public logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
