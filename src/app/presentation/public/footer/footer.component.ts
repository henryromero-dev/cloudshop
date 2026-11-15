import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { ContentStore } from '../../../application/state/content.store';
import { visibleSocialLinks } from '../../../core/model/content.model';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { CookieConsentService } from '../../shared/services/cookie-consent.service';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { SocialIconComponent } from './social-icon/social-icon.component';

const CATEGORY_LIMIT = 5;

type FooterColumn = 'shop' | 'categories' | 'account' | 'contact';

@Component({
  selector: 'cs-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatIconModule, TranslocoPipe, BrandLogoComponent, SocialIconComponent],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  public readonly year = new Date().getFullYear();
  private readonly content = inject(ContentStore);
  private readonly document = inject(DOCUMENT);
  protected readonly consent = inject(CookieConsentService);

  /** Only the networks the store filled in from the back office. With none, the icons are left out. */
  public readonly socialLinks = computed(() => visibleSocialLinks(this.content.socialLinks()));

  private readonly categoryRepository = inject(CategoryRepository);
  public readonly categories = safeResource({ stream: () => this.categoryRepository.listFeatured(CATEGORY_LIMIT) });

  /** Email and phone as the store set them in the back office; whichever is empty is left out. */
  public readonly email = computed(() => this.content.contact().email);
  public readonly phone = computed(() => this.content.contact().phone);
  public readonly phoneHref = computed(() => `tel:${(this.phone() ?? '').replace(/[^\d+]/g, '')}`);
  public readonly hasContact = computed(() => !!(this.email() || this.phone()));

  /** On phones each column folds away under its heading; only one is open at a time. */
  public readonly openColumn = signal<FooterColumn | null>(null);

  public toggle(column: FooterColumn): void {
    this.openColumn.update((current) => (current === column ? null : column));
  }

  public backToTop(): void {
    this.document.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
