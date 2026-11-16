import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../application/state/auth.store';
import { UserRole } from '../../../../core/model/auth.model';
import { DEFAULT_MENU_PREFERENCES, MenuPreferences } from '../../../../core/model/menu-preferences.model';
import { MenuPreferencesStoragePort } from '../../../../core/ports/menu-preferences-storage.port';
import { OrderChatRepository } from '../../../../core/ports/order-chat.repository';
import { MENU_GROUPS } from './sidebar-menu.model';
import { SidebarMenuComponent } from './sidebar-menu.component';

@Component({ standalone: true, template: '' })
class BlankPage {}

describe('SidebarMenuComponent', () => {
  let stored: MenuPreferences;
  let write: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>;
  let unreadThreads: number;
  let router: Router;

  const create = async (): Promise<ComponentFixture<SidebarMenuComponent>> => {
    const fixture = TestBed.createComponent(SidebarMenuComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };
  const html = (fixture: ComponentFixture<SidebarMenuComponent>) => fixture.nativeElement as HTMLElement;
  const query = <T extends Element>(fixture: ComponentFixture<SidebarMenuComponent>, selector: string) =>
    html(fixture).querySelector<T>(selector)!;
  const queryAll = <T extends Element>(fixture: ComponentFixture<SidebarMenuComponent>, selector: string) =>
    Array.from(html(fixture).querySelectorAll<T>(selector));
  const navigate = async (fixture: ComponentFixture<SidebarMenuComponent>, url: string) => {
    await router.navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const groupTitle = (fixture: ComponentFixture<SidebarMenuComponent>, id: string) =>
    query<HTMLButtonElement>(fixture, `[aria-controls="menu-group-${id}"]`);

  beforeEach(() => {
    stored = DEFAULT_MENU_PREFERENCES;
    write = vi.fn((preferences: MenuPreferences) => (stored = preferences));
    logout = vi.fn();
    unreadThreads = 0;
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } }),
      ],
      providers: [
        provideRouter([{ path: '**', component: BlankPage }]),
        { provide: AuthStore, useValue: { user: signal({ displayName: 'Ada Lovelace', role: UserRole.Admin }), logout } },
        { provide: MenuPreferencesStoragePort, useValue: { read: () => stored, write } },
        { provide: OrderChatRepository, useValue: { unreadThreads: () => of(unreadThreads) } },
      ],
    });
    router = TestBed.inject(Router);
  });

  it('shows the dashboard and every group with its links', async () => {
    const fixture = await create();

    expect(queryAll(fixture, '.sidebar-menu__group')).toHaveLength(MENU_GROUPS.length);
    const links = MENU_GROUPS.reduce((total, group) => total + group.items.length, 1);
    expect(queryAll(fixture, 'a.sidebar-menu__link')).toHaveLength(links);
  });

  it('has the reviews right below the categories', () => {
    const ids = MENU_GROUPS.map((group) => group.id);

    expect(ids.indexOf('reviews')).toBe(ids.indexOf('categories') + 1);
  });

  it('greets with the initials and role of whoever is signed in', async () => {
    const fixture = await create();

    expect(query(fixture, '.sidebar-menu__avatar').textContent?.trim()).toBe('AL');
    expect(query(fixture, '.sidebar-menu__user-name').textContent?.trim()).toBe('Ada Lovelace');
    expect(query(fixture, '.sidebar-menu__user-role').textContent).toContain('public.profile.role.admin');
  });

  describe('messages counter', () => {
    it('shows, on the Panel, how many conversations wait for an answer', async () => {
      unreadThreads = 3;
      const fixture = await create();
      // The counter is asked for on a timer, so it arrives a moment after the sidebar is drawn.
      await new Promise((resolve) => setTimeout(resolve, 10));
      fixture.detectChanges();

      const badge = query(fixture, '.sidebar-menu__badge');
      expect(badge.closest('a')?.getAttribute('href')).toBe('/backoffice/dashboard');
      expect(badge.textContent?.trim()).toBe('3');
      expect(badge.getAttribute('aria-label')).toBe('chat.unread: 3');
    });

    it('shows no badge when nothing is waiting', async () => {
      const fixture = await create();

      expect(html(fixture).querySelector('.sidebar-menu__badge')).toBeNull();
    });

    it('has no entry of its own in the menu: the Panel stays the current page while the messages page is open', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/messages');

      const current = queryAll(fixture, '[aria-current="page"]');
      expect(current.map((link) => link.getAttribute('href'))).toEqual(['/backoffice/dashboard']);
      expect(queryAll(fixture, 'a[href="/backoffice/messages"]')).toHaveLength(0);
    });
  });

  describe('current page', () => {
    it('marks the link of the page being shown', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/pago-movil');

      const current = queryAll(fixture, '[aria-current="page"]');
      expect(current).toHaveLength(1);
      expect(current[0].getAttribute('href')).toBe('/backoffice/pago-movil');
    });

    it('keeps the list marked while a record of it is being edited', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/order/4f9e?tab=items');

      const current = queryAll(fixture, '[aria-current="page"]');
      expect(current.map((link) => link.getAttribute('href'))).toEqual(['/backoffice/orders']);
    });

  });

  describe('groups', () => {
    const expandedIds = (fixture: ComponentFixture<SidebarMenuComponent>) =>
      MENU_GROUPS.filter((group) => groupTitle(fixture, group.id).getAttribute('aria-expanded') === 'true').map((group) => group.id);

    it('starts with every group closed when the page belongs to none', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/dashboard');

      expect(expandedIds(fixture)).toEqual([]);
    });

    it('opens only the group of the page being shown', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/order/4f9e');

      expect(expandedIds(fixture)).toEqual(['orders']);
    });

    it('opens the group of the page the user goes to, closing the one it was in', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/orders');
      expect(expandedIds(fixture)).toEqual(['orders']);

      await navigate(fixture, '/backoffice/pago-movil');
      expect(expandedIds(fixture)).toEqual(['settings']);

      await navigate(fixture, '/backoffice/dashboard');
      expect(expandedIds(fixture)).toEqual([]);
    });

    it('lets only one be open at a time: opening another closes the previous one', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/orders');

      groupTitle(fixture, 'products').click();
      fixture.detectChanges();

      expect(expandedIds(fixture)).toEqual(['products']);
    });

    it('closes the open group when its heading is pressed again, even the one with the current page', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/orders');

      groupTitle(fixture, 'orders').click();
      fixture.detectChanges();

      expect(expandedIds(fixture)).toEqual([]);
    });

    it('keeps the links of closed groups out of reach of the keyboard', async () => {
      const fixture = await create();
      await navigate(fixture, '/backoffice/orders');

      expect(query(fixture, '#menu-group-orders').hasAttribute('inert')).toBe(false);
      expect(query(fixture, '#menu-group-products').hasAttribute('inert')).toBe(true);
    });
  });

  describe('compact rail', () => {
    it('is toggled and remembered', async () => {
      const fixture = await create();
      const toggle = query<HTMLButtonElement>(fixture, '.sidebar-menu__compact-toggle');
      expect(html(fixture).classList.contains('is-compact')).toBe(false);
      expect(toggle.getAttribute('aria-pressed')).toBe('false');
      expect(toggle.getAttribute('aria-label')).toBe('backoffice.menu.collapse_menu');

      toggle.click();
      fixture.detectChanges();

      expect(html(fixture).classList.contains('is-compact')).toBe(true);
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(toggle.getAttribute('aria-label')).toBe('backoffice.menu.expand_menu');
      expect(write).toHaveBeenLastCalledWith({ compact: true });
    });

    it('starts compact when it was left compact', async () => {
      stored = { compact: true };
      const fixture = await create();

      expect(html(fixture).classList.contains('is-compact')).toBe(true);
    });

    it('keeps every link reachable even in closed groups, since the rail has no headings to unfold', async () => {
      stored = { compact: true };
      const fixture = await create();

      expect(query(fixture, '#menu-group-orders').hasAttribute('inert')).toBe(false);
    });
  });

  describe('mobile drawer', () => {
    const toggle = (fixture: ComponentFixture<SidebarMenuComponent>) =>
      query<HTMLButtonElement>(fixture, '.sidebar-menu__drawer-toggle');
    const isOpen = (fixture: ComponentFixture<SidebarMenuComponent>) => toggle(fixture).getAttribute('aria-expanded') === 'true';

    it('opens and closes from the button', async () => {
      const fixture = await create();
      expect(isOpen(fixture)).toBe(false);

      toggle(fixture).click();
      fixture.detectChanges();
      expect(isOpen(fixture)).toBe(true);
      expect(html(fixture).ownerDocument.body.style.overflow).toBe('hidden');

      toggle(fixture).click();
      fixture.detectChanges();
      expect(isOpen(fixture)).toBe(false);
      expect(html(fixture).ownerDocument.body.style.overflow).toBe('');
    });

    it('closes with Escape, giving the keyboard back to the button', async () => {
      const fixture = await create();
      toggle(fixture).click();
      fixture.detectChanges();
      // The test browser is desktop-wide, where this button is hidden and cannot hold focus: check the intent instead.
      const focus = vi.spyOn(toggle(fixture), 'focus');

      html(fixture).ownerDocument.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(isOpen(fixture)).toBe(false);
      expect(focus).toHaveBeenCalledOnce();
    });

    it('closes when the backdrop is tapped', async () => {
      const fixture = await create();
      toggle(fixture).click();
      fixture.detectChanges();

      query<HTMLElement>(fixture, '.sidebar-menu__backdrop').click();
      fixture.detectChanges();

      expect(isOpen(fixture)).toBe(false);
    });

    it('closes after going to a page', async () => {
      const fixture = await create();
      toggle(fixture).click();
      fixture.detectChanges();

      await navigate(fixture, '/backoffice/orders');

      expect(isOpen(fixture)).toBe(false);
    });

    it('gives the page its scroll back when the sidebar goes away', async () => {
      const fixture = await create();
      toggle(fixture).click();
      fixture.detectChanges();

      fixture.destroy();

      expect(document.body.style.overflow).toBe('');
    });
  });

  it('signs out and goes to the login page', async () => {
    const fixture = await create();
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    query<HTMLButtonElement>(fixture, 'button.sidebar-menu__action').click();

    expect(logout).toHaveBeenCalledOnce();
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });
});
