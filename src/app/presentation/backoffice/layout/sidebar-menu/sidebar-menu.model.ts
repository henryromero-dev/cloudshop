export interface MenuItem {
  labelKey: string;
  icon: string;
  route: string;
  /**
   * Paths for which this item is the current one. A trailing `/*` matches everything below it, so editing
   * (`/backoffice/order/:id`) keeps the list highlighted instead of leaving the whole menu unlit.
   */
  match: readonly string[];
}

export interface MenuGroup {
  id: string;
  labelKey: string;
  icon: string;
  items: readonly MenuItem[];
}

export const DASHBOARD_ITEM: MenuItem = {
  labelKey: 'backoffice.menu.dashboard',
  icon: 'dashboard',
  route: '/backoffice/dashboard',
  // The Messages page is a part of the Panel: its table is there, and "see all" leads to the rest of it.
  match: ['/backoffice/dashboard', '/backoffice/messages'],
};

export const MENU_GROUPS: readonly MenuGroup[] = [
  {
    id: 'content',
    labelKey: 'backoffice.menu.content',
    icon: 'edit_note',
    items: [
      { labelKey: 'backoffice.menu.texts', icon: 'text_fields', route: '/backoffice/content', match: ['/backoffice/content'] },
      {
        labelKey: 'backoffice.menu.magazine',
        icon: 'auto_stories',
        route: '/backoffice/magazine',
        match: ['/backoffice/magazine', '/backoffice/magazine/*'],
      },
    ],
  },
  {
    id: 'orders',
    labelKey: 'backoffice.menu.orders',
    icon: 'shopping_cart',
    items: [
      {
        labelKey: 'backoffice.menu.list',
        icon: 'list_alt',
        route: '/backoffice/orders',
        match: ['/backoffice/orders', '/backoffice/order/*'],
      },
      { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/order', match: ['/backoffice/order'] },
    ],
  },
  {
    id: 'products',
    labelKey: 'backoffice.menu.products',
    icon: 'checkroom',
    items: [
      { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/product', match: ['/backoffice/product'] },
      {
        labelKey: 'backoffice.menu.list',
        icon: 'list_alt',
        route: '/backoffice/products',
        match: ['/backoffice/products', '/backoffice/product/*'],
      },
    ],
  },
  {
    id: 'categories',
    labelKey: 'backoffice.menu.categories',
    icon: 'category',
    items: [
      { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/category', match: ['/backoffice/category'] },
      {
        labelKey: 'backoffice.menu.list',
        icon: 'list_alt',
        route: '/backoffice/categories',
        match: ['/backoffice/categories', '/backoffice/category/*'],
      },
    ],
  },
  {
    id: 'reviews',
    labelKey: 'backoffice.menu.reviews',
    icon: 'reviews',
    items: [{ labelKey: 'backoffice.menu.list', icon: 'list_alt', route: '/backoffice/reviews', match: ['/backoffice/reviews'] }],
  },
  {
    id: 'promotions',
    labelKey: 'backoffice.menu.promotions',
    icon: 'local_offer',
    items: [
      {
        labelKey: 'backoffice.menu.promoters',
        icon: 'campaign',
        route: '/backoffice/promoters',
        match: ['/backoffice/promoters', '/backoffice/promoter', '/backoffice/promoter/*'],
      },
      {
        labelKey: 'backoffice.menu.promo_codes',
        icon: 'confirmation_number',
        route: '/backoffice/promo-codes',
        match: ['/backoffice/promo-codes', '/backoffice/promo-code', '/backoffice/promo-code/*'],
      },
      {
        labelKey: 'backoffice.menu.promo_redemptions',
        icon: 'payments',
        route: '/backoffice/promo-redemptions',
        match: ['/backoffice/promo-redemptions'],
      },
    ],
  },
  {
    id: 'users',
    labelKey: 'backoffice.menu.users',
    icon: 'group',
    items: [
      { labelKey: 'backoffice.menu.create', icon: 'add', route: '/backoffice/customer', match: ['/backoffice/customer'] },
      {
        labelKey: 'backoffice.menu.list',
        icon: 'list_alt',
        route: '/backoffice/customers',
        match: ['/backoffice/customers', '/backoffice/customer/*'],
      },
    ],
  },
  {
    id: 'analytics',
    labelKey: 'backoffice.menu.analytics',
    icon: 'insights',
    items: [
      { labelKey: 'backoffice.menu.visits', icon: 'trending_up', route: '/backoffice/analytics', match: ['/backoffice/analytics'] },
    ],
  },
  {
    id: 'settings',
    labelKey: 'backoffice.menu.settings',
    icon: 'settings',
    items: [
      {
        labelKey: 'backoffice.menu.notifications',
        icon: 'notifications',
        route: '/backoffice/settings',
        match: ['/backoffice/settings'],
      },
      { labelKey: 'backoffice.menu.shipping', icon: 'local_shipping', route: '/backoffice/shipping', match: ['/backoffice/shipping'] },
      { labelKey: 'backoffice.menu.pago_movil', icon: 'smartphone', route: '/backoffice/pago-movil', match: ['/backoffice/pago-movil'] },
    ],
  },
];

/** A URL without its query string, fragment or trailing slash, which is what the match patterns are written against. */
export function pathOf(url: string): string {
  const path = url.split(/[?#]/)[0];
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

export function matchesPath(path: string, pattern: string): boolean {
  return pattern.endsWith('/*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern;
}

export const isItemActive = (item: MenuItem, path: string): boolean => item.match.some((pattern) => matchesPath(path, pattern));

export const isGroupActive = (group: MenuGroup, path: string): boolean => group.items.some((item) => isItemActive(item, path));
