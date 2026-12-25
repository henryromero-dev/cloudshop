import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { AnalyticsRepository } from '../../../core/ports/analytics.repository';

export const RANGES = [7, 30, 90] as const;

/** `YYYY-MM-DD` to `DD/MM`. */
const shortDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

const share = (value: number, max: number): number =>
  max > 0 ? Math.round((value / max) * 100) : 0;

@Component({
  selector: 'cs-analytics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [DecimalPipe, MatButtonToggleModule, MatIconModule, TranslocoPipe],
  templateUrl: './analytics.component.html',
  styleUrl: './analytics.component.scss',
})
export class AnalyticsComponent {
  private readonly repository = inject(AnalyticsRepository);

  protected readonly ranges = RANGES;
  protected readonly days = signal<number>(30);

  protected readonly summary = safeResource({
    params: () => this.days(),
    stream: ({ params }) => this.repository.getSummary(params),
  });

  protected readonly isEmpty = computed(() => (this.summary.value()?.totals.pageViews ?? 0) === 0);

  protected readonly pagesPerVisit = computed(() => {
    const totals = this.summary.value()?.totals;
    return totals && totals.visitors > 0 ? totals.pageViews / totals.visitors : 0;
  });

  protected readonly today = computed(() => this.summary.value()?.daily.at(-1)?.visitors ?? 0);

  /** One bar per day, as tall as that day's visitors compared with the busiest day. */
  protected readonly bars = computed(() => {
    const daily = this.summary.value()?.daily ?? [];
    const max = Math.max(0, ...daily.map((day) => day.visitors));
    return daily.map((day) => ({
      label: shortDate(day.date),
      visitors: day.visitors,
      pageViews: day.pageViews,
      height: day.visitors > 0 ? Math.max(4, share(day.visitors, max)) : 0,
    }));
  });

  protected readonly axis = computed(() => {
    const bars = this.bars();
    return bars.length
      ? [bars[0].label, bars[Math.floor(bars.length / 2)].label, bars[bars.length - 1].label]
      : [];
  });

  protected readonly topPages = computed(() => {
    const pages = this.summary.value()?.topPages ?? [];
    const max = Math.max(0, ...pages.map((page) => page.views));
    return pages.map((page) => ({
      name: page.path,
      count: page.views,
      width: share(page.views, max),
    }));
  });

  protected readonly topReferrers = computed(() => {
    const sources = this.summary.value()?.topReferrers ?? [];
    const max = Math.max(0, ...sources.map((source) => source.views));
    return sources.map((source) => ({
      name: source.host,
      count: source.views,
      width: share(source.views, max),
    }));
  });

  protected readonly devices = computed(() => {
    const devices = this.summary.value()?.devices ?? [];
    const total = devices.reduce((sum, item) => sum + item.visitors, 0);
    return devices.map((item) => ({
      device: item.device,
      count: item.visitors,
      width: share(item.visitors, total),
    }));
  });

  protected readonly referralClicks = computed(() =>
    (this.summary.value()?.referralClicks ?? []).map((item) => ({
      ...item,
      conversionRate: item.uniqueVisitors > 0 ? Math.min(100, Math.round((item.conversions / item.uniqueVisitors) * 1000) / 10) : 0,
    })),
  );
}
