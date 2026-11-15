import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SocialNetwork } from '../../../../core/model/content.model';

/** A simple line drawing for each network the footer can link to. The size comes from the parent's `font-size`. */
@Component({
  selector: 'cs-social-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  template: `
    <svg
      class="social-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @switch (network()) {
        @case ('instagram') {
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
        }
        @case ('tiktok') {
          <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5" />
          <path d="M14 4c.3 2.4 2 4.1 4.5 4.3" />
        }
        @case ('facebook') {
          <path d="M14.5 8H17V4.5h-2.7C11.7 4.5 10.5 6 10.5 8.3V11H8v3.500h2.500V21H14v-6.500h2.700l.5-3.500H14v-2c0-.6.2-1 .5-1z" />
        }
        @case ('pinterest') {
          <circle cx="12" cy="12" r="9" />
          <path d="M10.500 17.500 12 11" />
          <path d="M9.500 11c-.3-2.500 1.500-4 3.300-3.800 2.100.2 2.800 2.300 2 4.100-.7 1.600-2.200 2.300-3.300 1.600" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    .social-icon {
      width: 1em;
      height: 1em;
    }
  `,
})
export class SocialIconComponent {
  public readonly network = input.required<SocialNetwork>();
}
