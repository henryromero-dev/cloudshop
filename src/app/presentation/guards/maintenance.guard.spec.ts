import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../../application/state/auth.store';
import { ContentStore } from '../../application/state/content.store';
import { maintenancePageGuard, siteOpenGuard } from './maintenance.guard';

describe('maintenance guards', () => {
  const maintenance = signal(false);
  const isAdmin = signal(false);

  const run = (guard: typeof siteOpenGuard, url = '/') =>
    TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
  const where = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  beforeEach(() => {
    maintenance.set(false);
    isAdmin.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ContentStore, useValue: { maintenance } },
        { provide: AuthStore, useValue: { isAdmin } },
      ],
    });
  });

  describe('siteOpenGuard', () => {
    it('lets everybody in while the site is open', () => {
      expect(run(siteOpenGuard, '/shop')).toBe(true);
    });

    it('sends a visitor to the notice page, remembering the page they asked for', () => {
      maintenance.set(true);

      expect(where(run(siteOpenGuard, '/shop?g=F'))).toBe('/maintenance?returnUrl=%2Fshop%3Fg%3DF');
    });

    it('does not clutter the address when the visitor asked for the home', () => {
      maintenance.set(true);

      expect(where(run(siteOpenGuard, '/'))).toBe('/maintenance');
    });

    it('lets an admin in even while the site is closed to visitors', () => {
      maintenance.set(true);
      isAdmin.set(true);

      expect(run(siteOpenGuard, '/')).toBe(true);
      expect(run(siteOpenGuard, '/product/p-1')).toBe(true);
    });
  });

  describe('maintenancePageGuard', () => {
    it('shows the notice page only while the mode is on', () => {
      maintenance.set(true);
      expect(run(maintenancePageGuard)).toBe(true);
    });

    it('sends everybody to the home when the mode is off, so the notice cannot be reached', () => {
      expect(where(run(maintenancePageGuard, '/maintenance'))).toBe('/');
    });
  });
});
