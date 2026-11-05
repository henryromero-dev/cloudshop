import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSwitcherComponent } from '../../shared/components/language-switcher/language-switcher.component';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';

interface SocialLink {
  name: string;
  url: string;
}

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
  public readonly socialLinks: SocialLink[] = [
    { name: 'Instagram', url: 'https://instagram.com' },
    { name: 'TikTok', url: 'https://tiktok.com' },
    { name: 'Facebook', url: 'https://facebook.com' },
    { name: 'Pinterest', url: 'https://pinterest.com' },
  ];
}
