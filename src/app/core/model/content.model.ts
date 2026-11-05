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
