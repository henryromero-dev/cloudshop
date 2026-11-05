import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DashboardRepository, DashboardStats } from '../../core/ports/dashboard.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpDashboardRepository extends DashboardRepository {
  private readonly api = inject(ApiClient);

  public getStats(): Observable<DashboardStats> {
    return this.api.get<DashboardStats>('/admin/dashboard');
  }
}
