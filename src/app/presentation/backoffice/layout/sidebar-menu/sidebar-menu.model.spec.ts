import { describe, expect, it } from 'vitest';
import { routes } from '../../../../bootstrap/app.routes';
import {
  DASHBOARD_ITEM,
  MENU_GROUPS,
  MenuItem,
  isGroupActive,
  isItemActive,
  matchesPath,
  pathOf,
} from './sidebar-menu.model';

const group = (id: string) => MENU_GROUPS.find((candidate) => candidate.id === id)!;
const item = (id: string, route: string) => group(id).items.find((candidate) => candidate.route === route)!;

describe('sidebar menu model', () => {
  describe('pathOf', () => {
    it.each([
      ['/backoffice/orders?page=2', '/backoffice/orders'],
      ['/backoffice/orders#top', '/backoffice/orders'],
      ['/backoffice/orders/', '/backoffice/orders'],
      ['/', '/'],
    ])('reduces %s to %s', (url, path) => {
      expect(pathOf(url)).toBe(path);
    });
  });

  describe('matchesPath', () => {
    it('matches an exact path only', () => {
      expect(matchesPath('/backoffice/order', '/backoffice/order')).toBe(true);
      expect(matchesPath('/backoffice/orders', '/backoffice/order')).toBe(false);
      expect(matchesPath('/backoffice/order/abc', '/backoffice/order')).toBe(false);
    });

    it('matches everything below a wildcard, and not a longer sibling', () => {
      expect(matchesPath('/backoffice/order/abc', '/backoffice/order/*')).toBe(true);
      expect(matchesPath('/backoffice/orders', '/backoffice/order/*')).toBe(false);
      expect(matchesPath('/backoffice/order', '/backoffice/order/*')).toBe(false);
    });
  });

  it('keeps the list highlighted, and not "create", while editing a record', () => {
    const list = item('orders', '/backoffice/orders');
    const create = item('orders', '/backoffice/order');

    expect(isItemActive(list, '/backoffice/order/4f9e')).toBe(true);
    expect(isItemActive(create, '/backoffice/order/4f9e')).toBe(false);
    expect(isItemActive(create, '/backoffice/order')).toBe(true);
    expect(isItemActive(list, '/backoffice/order')).toBe(false);
  });

  it('lights the group that holds the current page', () => {
    expect(isGroupActive(group('products'), '/backoffice/product/abc')).toBe(true);
    expect(isGroupActive(group('orders'), '/backoffice/product/abc')).toBe(false);
    expect(isGroupActive(group('settings'), '/backoffice/pago-movil')).toBe(true);
  });

  it('gives every group a unique id, since the ids of the page are built from it', () => {
    const ids = MENU_GROUPS.map((candidate) => candidate.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('highlights something for every back-office page, so a new route cannot be left out of the menu unnoticed', () => {
    const backoffice = routes.find((route) => route.path === 'backoffice');
    const items: MenuItem[] = [DASHBOARD_ITEM, ...MENU_GROUPS.flatMap((candidate) => [...candidate.items])];
    const pages = (backoffice?.children ?? []).filter((route) => route.path && route.redirectTo === undefined);

    expect(pages.length).toBeGreaterThan(10);
    for (const page of pages) {
      const url = `/backoffice/${page.path!.replace(':id', 'abc')}`;
      const owners = items.filter((candidate) => isItemActive(candidate, url));
      expect(owners, `${url} should belong to exactly one menu item`).toHaveLength(1);
    }
  });
});
