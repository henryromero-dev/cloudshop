import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AnalyticsSummary, PageHit } from '../../core/model/analytics.model';
import { AnalyticsRepository } from '../../core/ports/analytics.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpAnalyticsRepository extends AnalyticsRepository {
  private readonly api = inject(ApiClient);

  /** Measuring is never allowed to bother the visitor: a failure is not announced with a toast. */
  public trackPageView(hit: PageHit): Observable<void> {
    return this.api.post<void>('/analytics/hit', hit, {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  public getSummary(days: number): Observable<AnalyticsSummary> {
    return this.api.get<AnalyticsSummary>('/admin/analytics', { params: { days } });
  }
}
