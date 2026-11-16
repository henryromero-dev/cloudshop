import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { InvalidCredentialsError, RegistrationConflictError } from '../../core/model/auth.model';
import { API_BASE_URL } from './api-base-url';
import { HttpAuthRepository } from './http-auth.repository';

describe('HttpAuthRepository', () => {
  let http: HttpTestingController;
  let repository: HttpAuthRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        HttpAuthRepository,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpAuthRepository);
  });

  it('sends the current and the new password to change it, and says nothing back', () => {
    let done = false;
    repository.changePassword({ currentPassword: 'secret-pass-1', newPassword: 'brand-new-pass' }).subscribe((value) => (done = value === undefined));

    const request = http.expectOne('http://api.test/auth/change-password');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ currentPassword: 'secret-pass-1', newPassword: 'brand-new-pass' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('asks for a code to be sent, with what the visitor typed, and says nothing back', () => {
    let done = false;
    repository.requestPasswordReset('ana@example.com').subscribe((value) => (done = value === undefined));

    const request = http.expectOne('http://api.test/auth/forgot-password');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ login: 'ana@example.com' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('chooses the new password with the code, and says nothing back', () => {
    let done = false;
    repository.resetPassword({ login: 'ana', code: '042917', newPassword: 'brand-new-pass' }).subscribe((value) => (done = value === undefined));

    const request = http.expectOne('http://api.test/auth/reset-password');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ login: 'ana', code: '042917', newPassword: 'brand-new-pass' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('returns the session the API issues', () => {
    const session = { accessToken: 'token', user: { id: '1', username: 'ana', displayName: 'ana', email: '', role: 'customer' } };
    let result: unknown;
    repository.login({ username: 'ana', password: 'secret-pass-1' }).subscribe((value) => (result = value));

    const request = http.expectOne('http://api.test/auth/login');
    expect(request.request.body).toEqual({ username: 'ana', password: 'secret-pass-1' });
    request.flush(session);
    expect(result).toEqual(session);
  });

  it('maps a 401 to InvalidCredentialsError', () => {
    let error: unknown;
    repository.login({ username: 'ana', password: 'wrong' }).subscribe({ error: (e: unknown) => (error = e) });

    http.expectOne('http://api.test/auth/login').flush({ code: 'invalid_credentials' }, { status: 401, statusText: 'Unauthorized' });
    expect(error).toBeInstanceOf(InvalidCredentialsError);
  });

  it('sends the bot-check token with the registration, and omits it when there is none', () => {
    repository.register({ username: 'ana', password: 'secret-pass-1', captchaToken: 'tok' }).subscribe();
    expect(http.expectOne('http://api.test/auth/register').request.body.captchaToken).toBe('tok');

    repository.register({ username: 'bob', password: 'secret-pass-1' }).subscribe();
    expect(http.expectOne('http://api.test/auth/register').request.body.captchaToken).toBeUndefined();
  });

  it('reads whether the API asks for a bot check', () => {
    let result: unknown;
    repository.getConfig().subscribe((value) => (result = value));

    http.expectOne('http://api.test/auth/config').flush({ captchaSiteKey: 'site' });
    expect(result).toEqual({ captchaSiteKey: 'site' });
  });

  it('omits blank optional fields when registering', () => {
    repository.register({ username: 'ana', password: 'secret-pass-1', email: '', displayName: '' }).subscribe();

    const request = http.expectOne('http://api.test/auth/register');
    expect(request.request.body.email).toBeUndefined();
    expect(request.request.body.displayName).toBeUndefined();
    request.flush({});
  });

  it('tells which field is already taken on a 409', () => {
    const errors: unknown[] = [];
    repository.register({ username: 'ana', password: 'secret-pass-1' }).subscribe({ error: (e: unknown) => errors.push(e) });
    http.expectOne('http://api.test/auth/register').flush({ code: 'username_taken' }, { status: 409, statusText: 'Conflict' });

    repository.register({ username: 'ana2', password: 'secret-pass-1', email: 'a@b.co' }).subscribe({ error: (e: unknown) => errors.push(e) });
    http.expectOne('http://api.test/auth/register').flush({ code: 'email_taken' }, { status: 409, statusText: 'Conflict' });

    expect(errors.map((e) => (e as RegistrationConflictError).field)).toEqual(['username', 'email']);
  });
});
