import { Injectable, computed, signal } from '@angular/core';

const STORAGE_KEY = 'baddies.consent';
/** Bump it when the categories change, so visitors are asked again about what is new. */
const VERSION = 1;

interface StoredConsent {
  v: number;
  analytics: boolean;
  at: string;
}

/**
 * What the visitor allowed. Necessary storage (cart, session, language) needs no consent and is always on; the only
 * optional category is analytics. Anything that measures visitors must check `analyticsAllowed()` first.
 */
@Injectable({ providedIn: 'root' })
export class CookieConsentService {
  /** The analytics choice, or `null` while the visitor has not decided. */
  private readonly choice = signal<boolean | null>(this.read());
  private readonly reopened = signal(false);

  public readonly decided = computed(() => this.choice() !== null);
  public readonly analyticsAllowed = computed(() => this.choice() === true);
  /** The banner is owed to the visitor: either no decision yet, or they asked to review it. */
  public readonly needsAttention = computed(() => !this.decided() || this.reopened());
  public readonly reviewing = this.reopened.asReadonly();

  public acceptAll(): void {
    this.save(true);
  }

  public rejectOptional(): void {
    this.save(false);
  }

  public save(analytics: boolean): void {
    this.choice.set(analytics);
    this.reopened.set(false);
    this.write({ v: VERSION, analytics, at: new Date().toISOString() });
  }

  /** Lets the visitor change their mind later (footer link). */
  public review(): void {
    this.reopened.set(true);
  }

  public dismissReview(): void {
    this.reopened.set(false);
  }

  /** Storage is missing on the server and may be blocked in the browser: both mean "not decided yet". */
  private read(): boolean | null {
    try {
      const parsed = JSON.parse(
        localStorage.getItem(STORAGE_KEY) ?? 'null',
      ) as Partial<StoredConsent> | null;
      return parsed?.v === VERSION && typeof parsed.analytics === 'boolean'
        ? parsed.analytics
        : null;
    } catch {
      return null;
    }
  }

  private write(consent: StoredConsent): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
    } catch {
      return;
    }
  }
}
