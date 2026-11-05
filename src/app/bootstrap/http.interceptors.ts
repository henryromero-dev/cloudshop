import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from '../application/state/auth.store';
import { SessionStoragePort } from '../core/ports/token-storage.port';
import { API_BASE_URL, SKIP_ERROR_NOTIFICATION } from '../infrastructure/http/api-base-url';
import { problemOf } from '../infrastructure/http/http-error';
import { NotificationService } from '../presentation/shared/services/notification.service';

const AUTH_PATHS = ['/auth/login', '/auth/register'];

/** True for the API itself (not for another path that merely starts with the same letters, like /api-docs). */
const isApiUrl = (url: string, apiUrl: string): boolean => url === apiUrl || url.startsWith(`${apiUrl}/`);

/**
 * Sends the session token to the API (and only to the API).
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiUrl = inject(API_BASE_URL);
  if (!isApiUrl(request.url, apiUrl)) {
    return next(request);
  }
  const token = inject(SessionStoragePort).read()?.accessToken;
  return next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request);
};

/**
 * Central failure handling: an expired session logs the user out and sends them to the login;
 * other failures raise a translated toast (unless the caller opted out because it renders the error inline).
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const apiUrl = inject(API_BASE_URL);
  const auth = inject(AuthStore);
  const router = inject(Router);
  const notifications = inject(NotificationService);
  const transloco = inject(TranslocoService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || !isApiUrl(request.url, apiUrl)) {
        return throwError(() => error);
      }

      const isAuthRequest = AUTH_PATHS.some((path) => request.url.endsWith(path));
      // Any rejected call while we believe the user is signed in means the session is gone (expired, or ended in
      // another tab). Only the first of several simultaneous 401s gets here: afterwards nobody is signed in.
      if (error.status === 401 && !isAuthRequest && auth.isAuthenticated()) {
        auth.logout();
        notifications.error('errors.session_expired');
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        return throwError(() => error);
      }

      if (!request.context.get(SKIP_ERROR_NOTIFICATION)) {
        const key = messageKeyFor(error, (candidate) => transloco.translate(candidate) !== candidate, request.method);
        if (key) {
          notifications.error(key);
        }
      }
      return throwError(() => error);
    }),
  );
};

/**
 * Picks the translation key for a failed response, or `null` when no message should be shown.
 */
export function messageKeyFor(
  error: HttpErrorResponse,
  hasTranslation: (key: string) => boolean,
  method = 'GET',
): string | null {
  if (error.status === 0) return 'errors.network';
  if (error.status === 401) return null;
  // A missing record when reading is a "not found" screen the caller handles; when saving or deleting it must be said.
  if (error.status === 404) return method === 'GET' ? null : 'errors.not_found';
  if (error.status === 403) return 'errors.forbidden';
  if (error.status === 429) return 'errors.too_many_requests';
  if (error.status === 413) return 'errors.file_too_large';
  if (error.status >= 500 && error.status !== 502 && error.status !== 503) return 'errors.server';

  const code = problemOf(error)?.code;
  const key = code ? `errors.code.${code}` : null;
  if (key && hasTranslation(key)) {
    return key;
  }
  return error.status === 400 ? 'errors.validation' : 'errors.unexpected';
}
