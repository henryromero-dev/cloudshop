import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsSummary } from '../../../core/model/analytics.model';
import { AnalyticsRepository } from '../../../core/ports/analytics.repository';
import { AnalyticsComponent } from './analytics.component';

const summary = (overrides: Partial<AnalyticsSummary> = {}): AnalyticsSummary => ({
  days: 7,
  totals: { visitors: 12, pageViews: 30 },
  daily: [
    { date: '2026-11-02', visitors: 0, pageViews: 0 },
    { date: '2026-11-03', visitors: 4, pageViews: 10 },
    { date: '2026-11-04', visitors: 8, pageViews: 20 },
  ],
  topPages: [
    { path: '/', views: 20 },
    { path: '/shop', views: 10 },
  ],
  topReferrers: [{ host: 'instagram.com', views: 5 }],
  devices: [
    { device: 'mobile', visitors: 9 },
    { device: 'desktop', visitors: 3 },
  ],
  ...overrides,
});

describe('AnalyticsComponent', () => {
  let getSummary: ReturnType<typeof vi.fn>;

  const open = async () => {
    const fixture = TestBed.createComponent(AnalyticsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  beforeEach(() => {
    getSummary = vi.fn(() => of(summary()));
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        { provide: AnalyticsRepository, useValue: { getSummary, trackPageView: vi.fn() } },
      ],
    });
  });

  it('asks for the last 30 days first and shows the totals', async () => {
    const fixture = await open();

    expect(getSummary).toHaveBeenCalledWith(30);
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('12');
    expect(text).toContain('30');
    // 30 page views over 12 visitors.
    expect(text).toContain('2.5');
  });

  it('draws one bar per day, the busiest at full height and a quiet day with none', async () => {
    const fixture = await open();
    const fills = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('.analytics__bar-fill'),
    );

    expect(fills.map((fill) => fill.style.height)).toEqual(['0%', '50%', '100%']);
  });

  it('lists pages, sources and devices with their share', async () => {
    const fixture = await open();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('/shop');
    expect(text).toContain('instagram.com');
    expect(text).toContain('75%');
    expect(text).toContain('backoffice.analytics.device.mobile');
  });

  it('reloads when another period is chosen', async () => {
    const fixture = await open();

    (fixture.componentInstance as unknown as { days: { set(value: number): void } }).days.set(7);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(getSummary).toHaveBeenLastCalledWith(7);
  });

  it('says so instead of drawing an empty chart when there are no visits', async () => {
    getSummary.mockReturnValue(
      of(summary({ totals: { visitors: 0, pageViews: 0 }, daily: [], topPages: [], devices: [] })),
    );
    const fixture = await open();

    expect(fixture.nativeElement.querySelector('.analytics__chart')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('backoffice.analytics.empty');
  });

  it('renders referral click metrics and conversion rate', async () => {
    getSummary.mockReturnValue(
      of(
        summary({
          referralClicks: [{ code: 'MARIA10', clicks: 20, uniqueVisitors: 10, conversions: 2 }],
        }),
      ),
    );
    const fixture = await open();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('MARIA10');
    expect(text).toContain('20%');
  });
});
