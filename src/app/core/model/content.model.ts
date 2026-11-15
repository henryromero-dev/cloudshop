export const CONTENT_LANGUAGES = ['en', 'es', 'fr', 'pt'] as const;
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];

/** Customized texts: `{ es: { 'public.announcement': '…' } }`. A text that is not listed uses the default one shipped with the app. */
export type ContentOverrides = Partial<Record<ContentLanguage, Record<string, string>>>;

export const MAX_CONTENT_LENGTH = 600;

export interface ContentSection {
  id: string;
  /** Texts of this block, in the order they appear on the page. */
  keys: readonly string[];
}

/**
 * Every text the back office can change, grouped by where it shows up. The layout is not editable.
 * The API accepts exactly these keys (keep both lists in sync).
 */
export const CONTENT_SECTIONS: readonly ContentSection[] = [
  { id: 'header', keys: ['public.announcement'] },
  {
    id: 'hero',
    keys: [
      'public.home.hero_eyebrow',
      'public.home.hero_line1',
      'public.home.hero_line2',
      'public.home.hero_line3',
      'public.home.hero_subtitle',
      'public.home.hero_cta_shop',
      'public.home.hero_cta_women',
      'public.home.hero_cta_men',
    ],
  },
  { id: 'marquee', keys: ['public.home.marquee'] },
  {
    id: 'sections',
    keys: [
      'public.home.categories_title',
      'public.home.categories_subtitle',
      'public.home.featured_title',
      'public.home.featured_subtitle',
      'public.home.new_title',
      'public.home.new_subtitle',
    ],
  },
  {
    id: 'collections',
    keys: [
      'public.home.women_title',
      'public.home.women_description',
      'public.home.men_title',
      'public.home.men_description',
      'public.home.see_collection',
    ],
  },
];

export const EDITABLE_CONTENT_KEYS: readonly string[] = CONTENT_SECTIONS.flatMap((section) => section.keys);

/** The social networks the footer can link to, in the order they are shown. Same list as the API's. */
export const SOCIAL_NETWORKS = ['instagram', 'tiktok', 'facebook', 'pinterest'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

/** Brand names are written the same in every language, so they are not translated. */
export const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  pinterest: 'Pinterest',
};

/** Profile address of the store on each network; `null` means "not set", and the footer then shows no link. */
export type SocialLinks = Record<SocialNetwork, string | null>;

export const NO_SOCIAL_LINKS: SocialLinks = { instagram: null, tiktok: null, facebook: null, pinterest: null };

/** How customers can reach the store. Each one is optional; the footer only shows the ones that are set. */
export interface ContactInfo {
  email: string | null;
  phone: string | null;
}

export const NO_CONTACT: ContactInfo = { email: null, phone: null };

export interface SocialLink {
  network: SocialNetwork;
  name: string;
  url: string;
}

/** The links the footer draws: only the networks that have an address, in the usual order. */
export function visibleSocialLinks(links: SocialLinks): SocialLink[] {
  return SOCIAL_NETWORKS.flatMap((network) => {
    const url = links[network]?.trim();
    return url ? [{ network, name: SOCIAL_LABELS[network], url }] : [];
  });
}
