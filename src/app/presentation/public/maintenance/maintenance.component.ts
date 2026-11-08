import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject, input } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../application/state/auth.store';
import { resolveReturnUrl } from '../../auth/utils/return-url';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';

/**
 * What visitors see while the store is "under construction". An admin who lands here (the server cannot tell them
 * from a visitor) is sent on to the page they were going to as soon as the page is alive in the browser.
 */
@Component({
  selector: 'cs-maintenance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [BrandLogoComponent, TranslocoPipe],
  templateUrl: './maintenance.component.html',
  styleUrl: './maintenance.component.scss',
})
export class MaintenanceComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  /** From the query string: the page the visitor asked for. */
  public readonly returnUrl = input<string>();

  constructor() {
    // A page that is only a notice must not end up in search results.
    const meta = inject(Meta);
    meta.addTag({ name: 'robots', content: 'noindex' });
    inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));

    afterNextRender(() => {
      if (this.auth.isAdmin()) {
        void this.router.navigateByUrl(this.destination());
      }
    });
  }

  /** In-app only, and never this very page (that would go nowhere). */
  private destination(): string {
    const url = resolveReturnUrl(this.returnUrl() ?? null);
    return url.startsWith('/maintenance') ? '/' : url;
  }
}
