import { Observable } from 'rxjs';
import { Credentials, RegisterCommand, Session } from '../model/auth.model';

export abstract class AuthRepository {
  abstract login(credentials: Credentials): Observable<Session>;
  abstract register(command: RegisterCommand): Observable<Session>;
}
