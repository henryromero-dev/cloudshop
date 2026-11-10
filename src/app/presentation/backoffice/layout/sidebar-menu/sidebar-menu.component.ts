import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../../application/state/auth.store';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';

interface MenuItem {
  labelKey: string;
  icon: string;
  route: string;
  exact: boolean;
}

interface MenuGroup {
  labelKey: string;
  icon: string;
  items: MenuItem[];
}

@Component({
  selector: 'cs-sidebar-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    BrandLogoComponent,
  ],
  templateUrl: './sidebar-menu.component.html',
  styleUrl: './sidebar-menu.component.scss',
})
export class SidebarMenuComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  public readonly user = this.auth.user;
  public readonly menuOpen = signal(false);

  public readonly groups: MenuGroup[] = [
    {
      labelKey: 'backoffice.menu.content',
      icon: 'edit_note',
      items: [
        { labelKey: 'backoffice.menu.texts', icon: 'text_fields', route: '/backoffice/content', exact: true },
        { labelKey: 'backoffice.menu.magazine', icon: 'auto_stories', route: '/backoffice/magazine', exact: false },
      ],
    },
    {
      labelKey: 'backoffice.menu.orders',
      icon: 'shopping_cart',
      items: [
        { labelKey: 'backoffice.menu.list', icon: 'list_alt', route: '/backoffice/orders', exact: true },
        { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/order', exact: true },
      ],
    },
    {
      labelKey: 'backoffice.menu.products',
      icon: 'checkroom',
      items: [
        { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/product', exact: true },
        { labelKey: 'backoffice.menu.list', icon: 'list_alt', route: '/backoffice/products', exact: true },
      ],
    },
    {
      labelKey: 'backoffice.menu.categories',
      icon: 'category',
      items: [
        { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/category', exact: true },
        { labelKey: 'backoffice.menu.list', icon: 'list_alt', route: '/backoffice/categories', exact: true },
      ],
    },
    {
      labelKey: 'backoffice.menu.users',
      icon: 'group',
      items: [
        { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/customer', exact: true },
        { labelKey: 'backoffice.menu.list', icon: 'list_alt', route: '/backoffice/customers', exact: true },
      ],
    },
    {
      labelKey: 'backoffice.menu.analytics',
      icon: 'insights',
      items: [{ labelKey: 'backoffice.menu.visits', icon: 'trending_up', route: '/backoffice/analytics', exact: true }],
    },
    {
      labelKey: 'backoffice.menu.settings',
      icon: 'settings',
      items: [{ labelKey: 'backoffice.menu.notifications', icon: 'notifications', route: '/backoffice/settings', exact: true }],
    },
  ];

  public toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  public closeOnNavigate(event: Event): void {
    if ((event.target as HTMLElement).closest('a')) {
      this.menuOpen.set(false);
    }
  }

  public logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
