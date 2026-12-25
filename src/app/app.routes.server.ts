import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Pages anyone can land on (and search engines read) are drawn on the server.
 * Everything that depends on who is signed in or on the cart lives in the browser only.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Server },
  { path: 'shop', renderMode: RenderMode.Server },
  { path: 'login', renderMode: RenderMode.Client },
  { path: 'register', renderMode: RenderMode.Client },
  { path: 'profile', renderMode: RenderMode.Client },
  { path: 'orders', renderMode: RenderMode.Client },
  { path: 'orders/**', renderMode: RenderMode.Client },
  { path: 'referrals', renderMode: RenderMode.Client },
  { path: 'checkout', renderMode: RenderMode.Client },
  { path: 'checkout/**', renderMode: RenderMode.Client },
  { path: 'backoffice', renderMode: RenderMode.Client },
  { path: 'backoffice/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
