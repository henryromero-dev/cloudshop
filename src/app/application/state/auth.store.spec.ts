import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuthConfig,
  TextCaptchaChallenge,
  Credentials,
  InvalidCredentialsError,
  RegisterCommand,
  Session,
  UserRole,
} from '../../core/model/auth.model';
import { AuthRepository } from '../../core/ports/auth.repository';
import { SessionStoragePort } from '../../core/ports/token-storage.port';
import { LocalSessionStorage } from '../../infrastructure/storage/local-session.storage';
import { AuthStore } from './auth.store';

const sessionFor = (role: UserRole, username = 'someone'): Session => ({
  accessToken: `token-${username}`,
  user: { id: username, username, displayName: username, email: '', role },
});

class FakeAuthRepository extends AuthRepository {
  public login(credentials: Credentials): Observable<Session> {
    if (credentials.username === 'admin' && credentials.password === 'admin123') {
      return of(sessionFor(UserRole.Admin, 'admin'));
    }
    return throwError(() => new InvalidCredentialsError());
  }

  public register(command: RegisterCommand): Observable<Session> {
    return of(sessionFor(UserRole.Customer, command.username));
  }

  public changePassword(): Observable<void> {
    return of(undefined);
  }

  public requestPasswordReset(): Observable<void> {
    return of(undefined);
  }

  public resetPassword(): Observable<void> {
    return of(undefined);
  }

  public getConfig(): Observable<AuthConfig> {
    return of({ captchaSiteKey: null, textCaptcha: false, passwordReset: false });
  }

  public getTextCaptcha(): Observable<TextCaptchaChallenge> {
    return of({ id: 'c1', image: 'data:image/svg+xml;base64,PHN2Zy8+' });
  }
}

describe('AuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthRepository, useClass: FakeAuthRepository },
        { provide: SessionStoragePort, useClass: LocalSessionStorage },
      ],
    });
  });

  it('starts unauthenticated', () => {
    expect(TestBed.inject(AuthStore).isAuthenticated()).toBe(false);
  });

  it('authenticates an admin and persists the session', async () => {
    const store = TestBed.inject(AuthStore);
    await firstValueFrom(store.login({ username: 'admin', password: 'admin123' }));

    expect(store.isAuthenticated()).toBe(true);
    expect(store.isAdmin()).toBe(true);
    expect(localStorage.getItem('baddies.session')).not.toBeNull();
  });

  it('keeps the session when the repository rejects the credentials', async () => {
    const store = TestBed.inject(AuthStore);
    await expect(firstValueFrom(store.login({ username: 'admin', password: 'nope' }))).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(store.isAuthenticated()).toBe(false);
  });

  it('signs a new customer in right after registering', async () => {
    const store = TestBed.inject(AuthStore);
    await firstValueFrom(store.register({ username: 'maria', password: 'secret-pass-1' }));

    expect(store.isAuthenticated()).toBe(true);
    expect(store.isAdmin()).toBe(false);
    expect(store.user()?.username).toBe('maria');
  });

  it('clears the session on logout', async () => {
    const store = TestBed.inject(AuthStore);
    await firstValueFrom(store.register({ username: 'maria', password: 'secret-pass-1' }));
    store.logout();

    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('baddies.session')).toBeNull();
  });

  it('ignores a stored session from an older format', () => {
    localStorage.setItem('baddies.session', JSON.stringify({ accessToken: 'x', operator: {} }));
    expect(TestBed.inject(AuthStore).isAuthenticated()).toBe(false);
  });

  it('changes the password through the repository, and the session goes on', async () => {
    const store = TestBed.inject(AuthStore);
    store.login({ username: 'admin', password: 'admin123' }).subscribe();
    const repository = TestBed.inject(AuthRepository);
    const change = vi.spyOn(repository, 'changePassword');

    await firstValueFrom(store.changePassword({ currentPassword: 'a', newPassword: 'bbbbbbbb' }));

    expect(change).toHaveBeenCalledWith({ currentPassword: 'a', newPassword: 'bbbbbbbb' });
    expect(store.isAuthenticated()).toBe(true);
  });
});
