import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ContentStore } from '../../../application/state/content.store';
import { visibleSocialLinks } from '../../../core/model/content.model';
import { CookieConsentService } from '../../shared/services/cookie-consent.service';
import { LanguageSwitcherComponent } from '../../shared/components/language-switcher/language-switcher.component';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';

@Component({
  selector: 'cs-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, TranslocoPipe, BrandLogoComponent, LanguageSwitcherComponent],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  public readonly year = new Date().getFullYear();
  private readonly content = inject(ContentStore);
  protected readonly consent = inject(CookieConsentService);

  /** Only the networks the store filled in from the back office. With none, the whole section is left out. */
  public readonly socialLinks = computed(() => visibleSocialLinks(this.content.socialLinks()));
}
