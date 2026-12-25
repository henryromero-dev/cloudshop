import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const FLEXIBLE_MIN_WIDTH_PX = 300;

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'flexible' | 'compact';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

let scriptPromise: Promise<TurnstileApi> | null = null;

/** Loads Cloudflare's script once, and only when a challenge is actually shown. A failed load can be retried. */
function loadTurnstile(): Promise<TurnstileApi> {
  const existing = (window as TurnstileWindow).turnstile;
  if (existing) {
    return Promise.resolve(existing);
  }
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const api = (window as TurnstileWindow).turnstile;
      return api ? resolve(api) : reject(new Error('turnstile_unavailable'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('turnstile_unavailable'));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    scriptPromise = null;
    throw error;
  });
  return scriptPromise;
}

/**
 * Cloudflare Turnstile challenge. Emits the token once the visitor passes, and `null` when it expires or breaks.
 * A token is good for a single check, so call `reset()` after the server has used (or refused) it.
 */
@Component({
  selector: 'cs-turnstile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: '<div #host class="turnstile" [class.turnstile--compact]="isCompact()"></div>',
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
    }

    .turnstile {
      display: block;
      width: 100%;
      min-height: 65px;
    }

    .turnstile--compact {
      display: flex;
      justify-content: center;
      min-height: 140px;
    }
  `,
})
export class TurnstileComponent {
  public readonly siteKey = input.required<string>();
  public readonly tokenChange = output<string | null>();
  /** The script could not be loaded (blocked or offline), or the challenge itself errored. */
  public readonly loadFailed = output<void>();

  public readonly isCompact = signal(false);

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private api: TurnstileApi | null = null;
  private widgetId: string | null = null;
  private destroyed = false;

  constructor() {
    // Browser only: `afterNextRender` never runs while the server draws the page.
    afterNextRender(() => void this.mount());
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      if (this.api && this.widgetId) {
        this.api.remove(this.widgetId);
      }
    });
  }

  public reset(): void {
    if (this.api && this.widgetId) {
      this.api.reset(this.widgetId);
    }
    this.tokenChange.emit(null);
  }

  private async mount(): Promise<void> {
    try {
      const api = await loadTurnstile();
      if (this.destroyed) {
        return;
      }
      const element = this.host().nativeElement;
      const availableWidth = element.getBoundingClientRect().width;
      const compact = availableWidth > 0 && availableWidth < FLEXIBLE_MIN_WIDTH_PX;
      this.isCompact.set(compact);

      this.api = api;
      this.widgetId = api.render(element, {
        sitekey: this.siteKey(),
        theme: 'light',
        size: compact ? 'compact' : 'flexible',
        callback: (token) => this.tokenChange.emit(token),
        'expired-callback': () => this.tokenChange.emit(null),
        // Cloudflare could not run the challenge (network, outage): the page may offer another way in.
        'error-callback': () => {
          this.tokenChange.emit(null);
          this.loadFailed.emit();
        },
      });
    } catch {
      this.loadFailed.emit();
    }
  }
}
