import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  AuthConfig,
  Credentials,
  InvalidCredentialsError,
  RegisterCommand,
  RegistrationConflictError,
  Session,
  TextCaptchaChallenge,
} from '../../core/model/auth.model';
import { AuthRepository } from '../../core/ports/auth.repository';
import { ApiClient } from './api-client';
import { isHttpError, problemOf } from './http-error';

@Injectable()
export class HttpAuthRepository extends AuthRepository {
  private readonly api = inject(ApiClient);

  public login(credentials: Credentials): Observable<Session> {
    return this.api.post<Session>('/auth/login', credentials).pipe(
      catchError((error: unknown) =>
        throwError(() => (isHttpError(error, 401) ? new InvalidCredentialsError() : error)),
      ),
    );
  }

  public getConfig(): Observable<AuthConfig> {
    return this.api.get<AuthConfig>('/auth/config');
  }

  public getTextCaptcha(): Observable<TextCaptchaChallenge> {
    return this.api.get<TextCaptchaChallenge>('/auth/captcha');
  }

  public register(command: RegisterCommand): Observable<Session> {
    const body = {
      username: command.username,
      password: command.password,
      email: command.email || undefined,
      displayName: command.displayName || undefined,
      captchaToken: command.captchaToken || undefined,
      textCaptchaId: command.textCaptchaId || undefined,
      textCaptchaAnswer: command.textCaptchaAnswer || undefined,
    };
    return this.api.post<Session>('/auth/register', body).pipe(
      catchError((error: unknown) => {
        if (isHttpError(error, 409)) {
          const code = problemOf(error)?.code;
          return throwError(() => new RegistrationConflictError(code === 'email_taken' ? 'email' : 'username'));
        }
        return throwError(() => error);
      }),
    );
  }
}
