import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PagoMovilAccount, Settings } from '../../core/model/settings.model';
import { SettingsRepository } from '../../core/ports/settings.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpSettingsRepository extends SettingsRepository {
  private readonly api = inject(ApiClient);

  public get(): Observable<Settings> {
    return this.api.get<Settings>('/admin/settings');
  }

  public save(settings: Settings): Observable<Settings> {
    return this.api.put<Settings>('/admin/settings', settings);
  }

  public getPagoMovil(): Observable<PagoMovilAccount> {
    return this.api.get<PagoMovilAccount>('/admin/settings/pago-movil');
  }

  public savePagoMovil(account: PagoMovilAccount): Observable<PagoMovilAccount> {
    return this.api.put<PagoMovilAccount>('/admin/settings/pago-movil', account);
  }
}
