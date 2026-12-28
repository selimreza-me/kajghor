import React from 'react';
import { t } from '../lib/i18n';
import type { AppBranding, LangCode } from '../types';

export function resolveBrandLogoSrc(branding?: AppBranding | null): string {
  if (!branding) return '';
  const dataUrl = (branding.logoDataUrl ?? '').trim();
  if (dataUrl.startsWith('data:image/')) return dataUrl;
  const url = (branding.logoUrl ?? '').trim();
  if (/^https?:\/\//i.test(url)) return url;
  return '';
}

export function resolveBrandName(lang: LangCode, branding?: AppBranding | null): string {
  if (!branding) return t(lang, 'brand');
  const candidate = lang === 'bn' ? branding.brandNameBn : branding.brandNameEn;
  return (candidate || '').trim() || t(lang, 'brand');
}

export function BrandLogo({
  lang,
  branding,
  size = 'md',
}: {
  lang: LangCode;
  branding?: AppBranding | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const src = resolveBrandLogoSrc(branding);
  const label = resolveBrandName(lang, branding);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const imgHeight = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8';
  const textCls =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={label}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${imgHeight} max-w-[168px] w-auto object-contain shrink-0`}
      />
    );
  }

  return (
    <span className={`${textCls} font-bold tracking-tight font-display text-orange-600 dark:text-orange-400 whitespace-nowrap shrink-0`}>
      {label}
    </span>
  );
}
