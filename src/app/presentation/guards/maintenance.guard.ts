import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../../application/state/auth.store';
import { ContentStore } from '../../application/state/content.store';

/**
 * Keeps visitors out of the storefront while it is "under construction": they are sent to the notice page, with the
 * page they asked for so it can be reopened later. An admin always gets in.
 *
 * The server draws the first request of every visit and cannot know who is an admin (the session lives in the
 * browser), so it treats everybody as a visitor and answers with a redirect. An admin lands on the notice page for a
 * moment and is sent on from there, already in the browser (see `MaintenanceComponent`).
 */
export const siteOpenGuard: CanActivateFn = (_route, state) => {
  const content = inject(ContentStore);
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!content.maintenance() || auth.isAdmin()) {
    return true;
  }
  return router.createUrlTree(['/maintenance'], {
    queryParams: state.url === '/' ? {} : { returnUrl: state.url },
  });
};

/** The notice page only exists while the mode is on; otherwise it goes to the home. */
export const maintenancePageGuard: CanActivateFn = () => {
  return inject(ContentStore).maintenance() ? true : inject(Router).createUrlTree(['/']);
};
