export type DeviceKind = 'mobile' | 'tablet' | 'desktop';

/** One page opened, as reported by the storefront. The API adds the rest (device, anonymous visitor id). */
export interface PageHit {
  path: string;
  /** `document.referrer` of the first page of a visit, when it came from another site. */
  referrer?: string;
  /** Optional `?ref=` promo code present on the landing URL. */
  referralCode?: string;
}

export interface ReferralMetric {
  code: string;
  clicks: number;
  uniqueVisitors: number;
  conversions: number;
}

export interface DailyTraffic {
  /** `YYYY-MM-DD`. */
  date: string;
  visitors: number;
  pageViews: number;
}

export interface AnalyticsSummary {
  days: number;
  totals: {
    /** Each day's distinct visitors added up: a person who returns on another day counts again. */
    visitors: number;
    pageViews: number;
  };
  /** One entry per day of the range, in order. */
  daily: DailyTraffic[];
  topPages: { path: string; views: number }[];
  topReferrers: { host: string; views: number }[];
  devices: { device: DeviceKind; visitors: number }[];
  referralClicks?: ReferralMetric[];
}
