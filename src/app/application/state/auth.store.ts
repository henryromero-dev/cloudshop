import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuthConfig, Credentials, RegisterCommand, Session, TextCaptchaChallenge, UserRole } from '../../core/model/auth.model';
import { AuthRepository } from '../../core/ports/auth.repository';
import { SessionStoragePort } from '../../core/ports/token-storage.port';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly repository = inject(AuthRepository);
  private readonly storage = inject(SessionStoragePort);

  private readonly sessionState = signal<Session | null>(this.storage.read());

  constructor() {
    // Signing in or out in another tab must show here too, instead of leaving a ghost session on screen.
    const stop = this.storage.onExternalChange(() => this.sessionState.set(this.storage.read()));
    inject(DestroyRef).onDestroy(stop);
  }

  public readonly session = this.sessionState.asReadonly();
  public readonly isAuthenticated = computed(() => this.sessionState()?.user != null);
  public readonly user = computed(() => this.sessionState()?.user ?? null);
  public readonly isAdmin = computed(() => this.user()?.role === UserRole.Admin);

  public login(credentials: Credentials): Observable<Session> {
    return this.repository.login(credentials).pipe(tap((session) => this.open(session)));
  }

  public config(): Observable<AuthConfig> {
    return this.repository.getConfig();
  }

  public textCaptcha(): Observable<TextCaptchaChallenge> {
    return this.repository.getTextCaptcha();
  }

  public register(command: RegisterCommand): Observable<Session> {
    return this.repository.register(command).pipe(tap((session) => this.open(session)));
  }

  public logout(): void {
    this.storage.clear();
    this.sessionState.set(null);
  }

  private open(session: Session): void {
    this.storage.write(session);
    this.sessionState.set(session);
  }
}
