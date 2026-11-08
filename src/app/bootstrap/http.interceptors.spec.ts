import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../application/state/auth.store';
import { Session, UserRole } from '../core/model/auth.model';
import { AuthRepository } from '../core/ports/auth.repository';
import { SessionStoragePort } from '../core/ports/token-storage.port';
import { API_BASE_URL } from '../infrastructure/http/api-base-url';
import { NotificationService } from '../presentation/shared/services/notification.service';
import { authInterceptor, errorInterceptor, messageKeyFor } from './http.interceptors';

const session: Session = {
  accessToken: 'secret-token',
  user: { id: '1', username: 'ana', displayName: 'ana', email: '', role: UserRole.Customer },
};

class MemorySessionStorage extends SessionStoragePort {
  public current: Session | null = session;
  public read() {
    return this.current;
  }
  public write(value: Session) {
    this.current = value;
  }
  public clear() {
    this.current = null;
  }
}

describe('http interceptors', () => {
  const notifications = { error: vi.fn(), success: vi.fn() };
  let http: HttpClient;
  let controller: HttpTestingController;
  let storage: MemorySessionStorage;

  beforeEach(() => {
    notifications.error.mockReset();
    storage = new MemorySessionStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        { provide: SessionStoragePort, useValue: storage },
        { provide: AuthRepository, useValue: {} },
        { provide: NotificationService, useValue: notifications },
        { provide: TranslocoService, useValue: { translate: (key: string) => (key === 'errors.code.insufficient_stock' ? 'No stock' : key) } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  it('sends the token to the API and to nobody else', () => {
    http.get('http://api.test/products').subscribe();
    http.get('https://other.example/data').subscribe();

    expect(controller.expectOne('http://api.test/products').request.headers.get('Authorization')).toBe('Bearer secret-token');
    expect(controller.expectOne('https://other.example/data').request.headers.has('Authorization')).toBe(false);
  });

  it('sends no Authorization header when signed out', () => {
    storage.current = null;
    http.get('http://api.test/products').subscribe();
    expect(controller.expectOne('http://api.test/products').request.headers.has('Authorization')).toBe(false);
  });

  it('logs the user out and goes to the login when the token is rejected', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(AuthStore);

    http.get('http://api.test/profile').subscribe({ error: () => undefined });
    controller.expectOne('http://api.test/profile').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(notifications.error).toHaveBeenCalledWith('errors.session_expired');
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('does not treat a failed login as an expired session', () => {
    http.post('http://api.test/auth/login', {}).subscribe({ error: () => undefined });
    controller.expectOne('http://api.test/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(storage.current).not.toBeNull();
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('shows a translated message for known business error codes', () => {
    http.post('http://api.test/checkout/orders', {}).subscribe({ error: () => undefined });
    controller
      .expectOne('http://api.test/checkout/orders')
      .flush({ code: 'insufficient_stock' }, { status: 409, statusText: 'Conflict' });

    expect(notifications.error).toHaveBeenCalledWith('errors.code.insufficient_stock');
  });
});

describe('messageKeyFor', () => {
  const failure = (status: number, code?: string) =>
    new HttpErrorResponse({ status, error: code ? { code } : null });
  const translated = (known: string[]) => (key: string) => known.includes(key);

  it('picks a generic key per status', () => {
    expect(messageKeyFor(failure(0), translated([]))).toBe('errors.network');
    expect(messageKeyFor(failure(403), translated([]))).toBe('errors.forbidden');
    expect(messageKeyFor(failure(429), translated([]))).toBe('errors.too_many_requests');
    expect(messageKeyFor(failure(500), translated([]))).toBe('errors.server');
    expect(messageKeyFor(failure(400), translated([]))).toBe('errors.validation');
  });

  it('stays quiet for 401 and for a 404 while reading, but says so when saving or deleting', () => {
    expect(messageKeyFor(failure(404), translated([]))).toBeNull();
    expect(messageKeyFor(failure(401), translated([]))).toBeNull();
    expect(messageKeyFor(failure(404), translated([]), 'PUT')).toBe('errors.not_found');
    expect(messageKeyFor(failure(404), translated([]), 'DELETE')).toBe('errors.not_found');
  });

  it('explains oversized uploads', () => {
    expect(messageKeyFor(failure(413), translated([]), 'POST')).toBe('errors.file_too_large');
  });

  it('explains that the store is closed, which the API answers with a 503 (not the generic server error)', () => {
    expect(messageKeyFor(failure(503, 'store_closed'), translated(['errors.code.store_closed']), 'POST')).toBe('errors.code.store_closed');
  });

  it('prefers the specific code and falls back when it has no translation', () => {
    expect(messageKeyFor(failure(409, 'duplicate_sku'), translated(['errors.code.duplicate_sku']))).toBe('errors.code.duplicate_sku');
    expect(messageKeyFor(failure(409, 'never_heard_of_it'), translated([]))).toBe('errors.unexpected');
  });
});
