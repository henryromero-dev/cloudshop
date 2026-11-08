import { describe, expect, it } from 'vitest';
import { NO_SOCIAL_LINKS, visibleSocialLinks } from './content.model';

describe('visibleSocialLinks', () => {
  it('shows nothing when no network has an address', () => {
    expect(visibleSocialLinks(NO_SOCIAL_LINKS)).toEqual([]);
  });

  it('shows only the networks that have an address, in the usual order, whatever order they were filled in', () => {
    const links = visibleSocialLinks({
      instagram: null,
      tiktok: 'https://tiktok.com/@baddies',
      facebook: null,
      pinterest: 'https://pinterest.com/baddies',
    });

    expect(links).toEqual([
      { network: 'tiktok', name: 'TikTok', url: 'https://tiktok.com/@baddies' },
      { network: 'pinterest', name: 'Pinterest', url: 'https://pinterest.com/baddies' },
    ]);
  });

  it('treats a blank or whitespace-only address as not set', () => {
    expect(visibleSocialLinks({ ...NO_SOCIAL_LINKS, instagram: '', facebook: '   ' })).toEqual([]);
  });
});
