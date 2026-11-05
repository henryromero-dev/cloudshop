import { Observable } from 'rxjs';
import { Profile } from '../model/profile.model';

/**
 * Profile of the signed-in user; the session identifies whose profile it is.
 */
export abstract class ProfileRepository {
  abstract get(): Observable<Profile>;
  abstract save(profile: Profile): Observable<Profile>;
}
