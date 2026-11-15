import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map, startWith, timer } from 'rxjs';
import { AuthStore } from '../../../../application/state/auth.store';
import { UnreadMessagesStore } from '../../../../application/state/unread-messages.store';
import { MenuPreferencesStoragePort } from '../../../../core/ports/menu-preferences-storage.port';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { DASHBOARD_ITEM, MENU_GROUPS, isGroupActive, isItemActive, pathOf } from './sidebar-menu.model';

const UNREAD_POLL_MS = 30_000;

@Component({
  selector: 'cs-sidebar-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatIconModule, MatTooltipModule, TranslocoPipe, BrandLogoComponent],
  templateUrl: './sidebar-menu.component.html',
  styleUrl: './sidebar-menu.component.scss',
  host: {
    '[class.is-compact]': 'compact()',
    '(document:keydown.escape)': 'closeDrawer(true)',
  },
})
export class SidebarMenuComponent {
  private readonly auth = inject(AuthStore);
  private readonly unreadStore = inject(UnreadMessagesStore);
  private readonly router = inject(Router);
  private readonly storage = inject(MenuPreferencesStoragePort);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);

  private readonly drawerToggle = viewChild<ElementRef<HTMLButtonElement>>('drawerToggle');
  private readonly firstLink = viewChild<ElementRef<HTMLAnchorElement>>('firstLink');

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
      startWith(pathOf(this.router.url)),
    ),
    { requireSync: true },
  );
  private readonly currentGroupId = (): string | null => MENU_GROUPS.find((group) => isGroupActive(group, this.path()))?.id ?? null;

  /** Only the group the user is in is open, and only one can be at a time. */
  private readonly openGroupId = signal<string | null>(this.currentGroupId());

  public readonly user = this.auth.user;
  public readonly initials = computed(() => {
    const words = (this.user()?.displayName ?? '').trim().split(/\s+/).filter(Boolean);
    return words
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join('');
  });

  /** Mobile drawer. On desktop the sidebar is always on screen, so this only matters below the `md` breakpoint. */
  public readonly drawerOpen = signal(false);
  private readonly compactState = signal(this.storage.read().compact);
  public readonly compact = this.compactState.asReadonly();

  public readonly dashboard = computed(() => ({ ...DASHBOARD_ITEM, active: isItemActive(DASHBOARD_ITEM, this.path()) }));

  public readonly unreadMessages = this.unreadStore.threads;

  public readonly groups = computed(() => {
    const path = this.path();
    return MENU_GROUPS.map((group) => ({
      ...group,
      active: isGroupActive(group, path),
      // The compact rail has no group headings to unfold, so every item must stay reachable.
      expanded: this.compact() || this.openGroupId() === group.id,
      items: group.items.map((item) => ({ ...item, active: isItemActive(item, path) })),
    }));
  });

  constructor() {
    timer(0, UNREAD_POLL_MS)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.unreadStore.refresh());

    // Arriving in a section (a link, a redirect, the back button) opens its group and closes whatever was open.
    effect(() => this.openGroupId.set(this.currentGroupId()));

    effect(() => {
      this.path();
      this.drawerOpen.set(false);
    });

    // With the drawer open the page behind it must not scroll under the finger.
    effect(() => {
      this.document.body.style.overflow = this.drawerOpen() ? 'hidden' : '';
    });
    inject(DestroyRef).onDestroy(() => (this.document.body.style.overflow = ''));
  }

  public toggleCompact(): void {
    this.compactState.update((compact) => !compact);
    this.storage.write({ compact: this.compact() });
  }

  public toggleGroup(id: string): void {
    this.openGroupId.update((open) => (open === id ? null : id));
  }

  public toggleDrawer(): void {
    if (this.drawerOpen()) {
      this.closeDrawer(true);
      return;
    }
    this.drawerOpen.set(true);
    afterNextRender(() => this.firstLink()?.nativeElement.focus(), { injector: this.injector });
  }

  /** `restoreFocus` puts the keyboard back on the button that opened the drawer, so it is not lost behind a hidden panel. */
  public closeDrawer(restoreFocus = false): void {
    if (!this.drawerOpen()) {
      return;
    }
    this.drawerOpen.set(false);
    if (restoreFocus) {
      this.drawerToggle()?.nativeElement.focus();
    }
  }

  public logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
