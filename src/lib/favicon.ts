import type { AppBranding } from '../types';

export const DEFAULT_FAVICON_DATA_URL =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#ea580c"/><path d="M18 20h10v24H18zm16 12l12-12h-11l-7 7 7 17h11L34 32z" fill="#fff"/></svg>',
  );

export function resolveFaviconHref(branding: AppBranding | null): string {
  const dataUrl = branding?.faviconDataUrl?.trim();
  if (dataUrl && dataUrl.startsWith('data:image/')) return dataUrl;
  const url = branding?.faviconUrl?.trim();
  if (url && /^https?:\/\//i.test(url)) return url;
  return DEFAULT_FAVICON_DATA_URL;
}

export function applyAppFavicon(branding: AppBranding | null): void {
  const href = resolveFaviconHref(branding);
  const ensureLink = (rel: string): HTMLLinkElement => {
    let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el) {
      el = document.createElement('link');
      el.rel = rel;
      document.head.appendChild(el);
    }
    return el;
  };
  const iconLink = ensureLink('icon');
  iconLink.href = href;
  if (href.startsWith('data:image/svg+xml')) {
    iconLink.type = 'image/svg+xml';
  } else if (href.startsWith('data:image/png')) {
    iconLink.type = 'image/png';
  } else {
    iconLink.removeAttribute('type');
  }

  const appleLink = ensureLink('apple-touch-icon');
  appleLink.href = href;
}
