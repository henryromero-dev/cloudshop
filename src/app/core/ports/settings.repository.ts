import { Observable } from 'rxjs';
import { Settings } from '../model/settings.model';

/** Back-office access to the store-wide parameters. */
export abstract class SettingsRepository {
  abstract get(): Observable<Settings>;
  abstract save(settings: Settings): Observable<Settings>;
}
