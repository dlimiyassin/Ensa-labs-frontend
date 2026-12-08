import { SocialLinksDTO } from '../models/api.models';

export type SocialPlatform = keyof SocialLinksDTO;

export interface SocialPlatformInfo {
  readonly key: SocialPlatform;
  readonly label: string;
  /** PrimeIcons class; the X logo has no PrimeIcon and is drawn as SVG. */
  readonly icon?: string;
  readonly placeholder: string;
}

/** Social networks a lab can link to, in display order. */
export const SOCIAL_PLATFORMS: readonly SocialPlatformInfo[] = [
  { key: 'facebook', label: 'Facebook', icon: 'pi pi-facebook', placeholder: 'https://www.facebook.com/…' },
  { key: 'linkedin', label: 'LinkedIn', icon: 'pi pi-linkedin', placeholder: 'https://www.linkedin.com/company/…' },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/…' },
  { key: 'youtube', label: 'YouTube', icon: 'pi pi-youtube', placeholder: 'https://www.youtube.com/@…' },
  { key: 'instagram', label: 'Instagram', icon: 'pi pi-instagram', placeholder: 'https://www.instagram.com/…' }
];

/** Empty, or an http(s) address without spaces (same rule as the API). */
export const SOCIAL_URL_PATTERN = /^$|^https?:\/\/[^ ]+$/;

/** The filled links of a lab, in display order. */
export function socialEntries(links: SocialLinksDTO | null | undefined): { platform: SocialPlatformInfo; url: string }[] {
  return SOCIAL_PLATFORMS
    .map((platform) => ({ platform, url: (links?.[platform.key] ?? '').trim() }))
    .filter((entry) => !!entry.url);
}
