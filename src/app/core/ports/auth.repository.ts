import { Observable } from 'rxjs';
import { AuthConfig, ChangePasswordCommand, Credentials, RegisterCommand, ResetPasswordCommand, Session, TextCaptchaChallenge } from '../model/auth.model';

export abstract class AuthRepository {
  abstract login(credentials: Credentials): Observable<Session>;
  abstract register(command: RegisterCommand): Observable<Session>;
  abstract getConfig(): Observable<AuthConfig>;
  /** Asks for a code to be sent to the email of the account. It answers the same whether the account exists or not. */
  abstract requestPasswordReset(login: string): Observable<void>;
  /** Chooses a new password with the code that was sent. */
  abstract resetPassword(command: ResetPasswordCommand): Observable<void>;
  abstract changePassword(command: ChangePasswordCommand): Observable<void>;
  abstract getTextCaptcha(): Observable<TextCaptchaChallenge>;
}
