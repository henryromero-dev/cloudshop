import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../../application/state/auth.store';

/**
 * Back office access: anonymous visitors go to the login, signed-in customers go back to the storefront.
 */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: '/backoffice' } });
  }
  return auth.isAdmin() ? true : router.createUrlTree(['/']);
};

/**
 * Pages that need any signed-in user (e.g. the profile).
 */
export const accountGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return auth.isAuthenticated()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/**
 * The login page is only for anonymous visitors; everyone else is sent to their home.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree([auth.isAdmin() ? '/backoffice/dashboard' : '/']);
};
