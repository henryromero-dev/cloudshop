import { Observable } from 'rxjs';
import { PagoMovilAccount, Settings } from '../model/settings.model';

/** Back-office access to the store-wide parameters. */
export abstract class SettingsRepository {
  abstract get(): Observable<Settings>;
  abstract save(settings: Settings): Observable<Settings>;
  abstract getPagoMovil(): Observable<PagoMovilAccount>;
  abstract savePagoMovil(account: PagoMovilAccount): Observable<PagoMovilAccount>;
}
