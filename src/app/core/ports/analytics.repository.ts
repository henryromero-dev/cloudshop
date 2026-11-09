import { Observable } from 'rxjs';
import { AnalyticsSummary, PageHit } from '../model/analytics.model';

export abstract class AnalyticsRepository {
  /** Reports a page opened. Callers must have the visitor's consent first. */
  abstract trackPageView(hit: PageHit): Observable<void>;
  abstract getSummary(days: number): Observable<AnalyticsSummary>;
}
