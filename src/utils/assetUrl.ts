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
