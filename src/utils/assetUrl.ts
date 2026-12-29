export const DEFAULT_LOGO_URL = '/assets/aistudio/wamamaye__924203cf.jpeg';

const LEGACY_DEFAULT_LOGO_SUBSTRING = 'image_6d7a2e61.jpg';

/**
 * Resolves static asset paths safely across root domains (Netlify, Vercel, AI Studio)
 * and subpath hosting (GitHub Pages project sites like /atlasstore/).
 */
export function resolveAssetUrl(rawUrl?: string | null): string {
  const url = (rawUrl || '').trim();
  if (!url) return '';

  // Leave external, data, blob, and protocol-relative URLs untouched
  if (/^(https?:|data:|blob:|\/\/)/i.test(url)) {
    return url;
  }

  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');

  if (url.startsWith('./assets/')) {
    return `${base}${url.slice(2)}`;
  }
  if (url.startsWith('/assets/')) {
    return `${base}${url.slice(1)}`;
  }
  if (url.startsWith('/src/assets/')) {
    return `${base}${url.slice(5)}`;
  }
  if (url.startsWith('assets/')) {
    return `${base}${url}`;
  }

  if (url.startsWith('/')) {
    return `${base}${url.slice(1)}`;
  }

  return url;
}

/**
 * Resolves the store logo URL, automatically upgrading empty or legacy default
 * logo references to the current Lambert Wamamaye Shop logo while preserving
 * any custom logo uploaded by the admin.
 */
export function resolveLogoUrl(rawUrl?: string | null): string {
  const url = (rawUrl || '').trim();
  if (!url || url.includes(LEGACY_DEFAULT_LOGO_SUBSTRING)) {
    return resolveAssetUrl(DEFAULT_LOGO_URL);
  }
  return resolveAssetUrl(url);
}
