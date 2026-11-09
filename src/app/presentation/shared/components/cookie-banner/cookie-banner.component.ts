import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CookieConsentService } from '../../services/cookie-consent.service';

/** Asks once what may be stored beyond what the shop needs to work, and stays out of the way afterwards. */
@Component({
  selector: 'cs-cookie-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatSlideToggleModule, RouterLink, TranslocoPipe],
  templateUrl: './cookie-banner.component.html',
  styleUrl: './cookie-banner.component.scss',
})
export class CookieBannerComponent {
  protected readonly consent = inject(CookieConsentService);

  /**
   * The stored choice only exists in the browser, so the server cannot know whether to show the banner. It always
   * draws it hidden, and the browser reveals it once the page is alive and the visitor has not decided: nothing
   * flashes while the app loads, and the markup is the same on both sides (so hydration has nothing to fix).
   */
  private readonly alive = signal(false);
  protected readonly visible = computed(() => this.alive() && this.consent.needsAttention());

  protected readonly detailsOpen = signal(false);
  protected readonly analyticsDraft = signal(false);
  /** Reviewing from the footer goes straight to the details. */
  protected readonly showDetails = computed(() => this.detailsOpen() || this.consent.reviewing());

  constructor() {
    afterNextRender(() => this.alive.set(true));
    effect(() => {
      if (this.consent.reviewing()) {
        untracked(() => this.analyticsDraft.set(this.consent.analyticsAllowed()));
      }
    });
  }

  protected saveSelection(): void {
    this.consent.save(this.analyticsDraft());
    this.detailsOpen.set(false);
  }
}
