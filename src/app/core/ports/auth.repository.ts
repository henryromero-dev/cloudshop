import { Observable } from 'rxjs';
import { AuthConfig, Credentials, RegisterCommand, Session, TextCaptchaChallenge } from '../model/auth.model';

export abstract class AuthRepository {
  abstract login(credentials: Credentials): Observable<Session>;
  abstract register(command: RegisterCommand): Observable<Session>;
  abstract getConfig(): Observable<AuthConfig>;
  abstract getTextCaptcha(): Observable<TextCaptchaChallenge>;
}
