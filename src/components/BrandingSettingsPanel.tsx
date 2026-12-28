import React from 'react';
import { Upload, RotateCcw, Check, AlertCircle } from 'lucide-react';
import { isPlatformOwnerEmail, saveAppBranding } from '../lib/store';
import { applyAppFavicon, resolveFaviconHref } from '../lib/favicon';
import { t } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';
import { btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type { AppBranding, LangCode } from '../types';

const MAX_UPLOAD_BYTES = 500 * 1024;
const MAX_DATA_URL_LEN = 240000;
const MAX_FAVICON_DATA_URL_LEN = 110000;

function compressRasterImage(
  file: File,
  maxW: number,
  maxH: number,
  maxLen: number,
  keepSquare = false,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml' || file.type === 'image/x-icon' || file.type === 'image/vnd.microsoft.icon') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('DECODE_FAILED'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        if (keepSquare) {
          const size = Math.min(maxW, Math.max(32, Math.max(img.naturalWidth, img.naturalHeight)));
          canvas.width = size;
          canvas.height = size;
          const ratio = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
          const drawW = Math.round((img.naturalWidth || size) * ratio);
          const drawH = Math.round((img.naturalHeight || size) * ratio);
          ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
        } else {
          let width = img.naturalWidth || maxW;
          let height = img.naturalHeight || maxH;
          const ratio = Math.min(maxW / width, maxH / height, 1);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);
        }
        const compressed = canvas.toDataURL('image/png', 0.9);
        resolve(compressed.length <= maxLen ? compressed : canvas.toDataURL('image/webp', 0.85));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function BrandingSettingsPanel({
  lang,
  currentUserUid,
  currentUserEmail,
  branding,
  onBrandingUpdated,
}: {
  lang: LangCode;
  currentUserUid: string;
  currentUserEmail: string | null;
  branding: AppBranding | null;
  onBrandingUpdated: (next: AppBranding) => void;
}) {
  const isOwner = isPlatformOwnerEmail(currentUserEmail);
  const [siteTitle, setSiteTitle] = React.useState(branding?.siteTitle ?? '');
  const [brandNameBn, setBrandNameBn] = React.useState(branding?.brandNameBn ?? '');
  const [brandNameEn, setBrandNameEn] = React.useState(branding?.brandNameEn ?? '');
  const [logoDataUrl, setLogoDataUrl] = React.useState(branding?.logoDataUrl ?? '');
  const [logoUrl, setLogoUrl] = React.useState(branding?.logoUrl ?? '');
  const [faviconDataUrl, setFaviconDataUrl] = React.useState(branding?.faviconDataUrl ?? '');
  const [faviconUrl, setFaviconUrl] = React.useState(branding?.faviconUrl ?? '');
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setSiteTitle(branding?.siteTitle ?? '');
    setBrandNameBn(branding?.brandNameBn ?? '');
    setBrandNameEn(branding?.brandNameEn ?? '');
    setLogoDataUrl(branding?.logoDataUrl ?? '');
    setLogoUrl(branding?.logoUrl ?? '');
    setFaviconDataUrl(branding?.faviconDataUrl ?? '');
    setFaviconUrl(branding?.faviconUrl ?? '');
  }, [branding]);

  const previewBranding: AppBranding = {
    ownerUid: branding?.ownerUid || currentUserUid,
    siteTitle,
    brandNameBn,
    brandNameEn,
    logoDataUrl,
    logoUrl,
    faviconDataUrl,
    faviconUrl,
  };

  const previewFaviconSrc = resolveFaviconHref(previewBranding);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, target: 'logo' | 'favicon') => {
    setError('');
    setSaved(false);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t(lang, 'brandingInvalidFile'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(t(lang, 'brandingFileTooBig'));
      return;
    }
    try {
      const processed =
        target === 'favicon'
          ? await compressRasterImage(file, 64, 64, MAX_FAVICON_DATA_URL_LEN, true)
          : await compressRasterImage(file, 360, 128, MAX_DATA_URL_LEN, false);
      const maxAllowed = target === 'favicon' ? MAX_FAVICON_DATA_URL_LEN : MAX_DATA_URL_LEN;
      if (processed.length > maxAllowed) {
        setError(t(lang, 'brandingFileTooBig'));
        return;
      }
      if (target === 'favicon') {
        setFaviconDataUrl(processed);
        setFaviconUrl('');
      } else {
        setLogoDataUrl(processed);
        setLogoUrl('');
      }
    } catch {
      setError(t(lang, 'brandingInvalidFile'));
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setError('');
    setSaved(false);
    const cleanLogoUrl = logoUrl.trim();
    const cleanFaviconUrl = faviconUrl.trim();
    if (cleanLogoUrl && !/^https?:\/\//i.test(cleanLogoUrl)) {
      setError(t(lang, 'brandingInvalidUrl'));
      return;
    }
    if (cleanFaviconUrl && !/^https?:\/\//i.test(cleanFaviconUrl)) {
      setError(t(lang, 'brandingInvalidUrl'));
      return;
    }
    setBusy(true);
    try {
      const updated = await saveAppBranding({
        ownerUid: branding?.ownerUid || currentUserUid,
        siteTitle: siteTitle.trim(),
        brandNameBn: brandNameBn.trim(),
        brandNameEn: brandNameEn.trim(),
        logoDataUrl,
        logoUrl: logoDataUrl ? '' : cleanLogoUrl,
        faviconDataUrl,
        faviconUrl: faviconDataUrl ? '' : cleanFaviconUrl,
      });
      onBrandingUpdated(updated);
      applyAppFavicon(updated);
      if (updated.siteTitle?.trim()) {
        document.title = updated.siteTitle.trim();
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'SITE_TITLE_SCHEMA_MISSING') {
        setError(
          lang === 'bn'
            ? 'টাইটেল সেভ করতে Supabase SQL Editor-এ আপডেট করা supabase/schema.sql একবার রান করুন।'
            : 'Please run the updated supabase/schema.sql once in Supabase SQL Editor to save the software title.',
        );
      } else if (msg === 'FAVICON_SCHEMA_MISSING') {
        setError(t(lang, 'brandingFaviconSchemaMissing'));
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  if (!isOwner) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {t(lang, 'brandingOwnerOnly')}
      </p>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        {t(lang, 'brandingDesc')}
      </p>

      {/* Title & Brand Names */}
      <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <label className={labelCls}>
            {lang === 'bn' ? 'সফটওয়্যার টাইটেল (Browser Tab Title)' : 'Software Title (Browser Tab Title)'}
          </label>
          <input
            type="text"
            value={siteTitle}
            onChange={(e) => setSiteTitle(e.target.value)}
            placeholder={lang === 'bn' ? 'যেমন: কাজঘর — টিম ম্যানেজমেন্ট সফটওয়্যার' : 'e.g. KajGhor — Team Management Software'}
            className={inputCls}
            maxLength={120}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              {lang === 'bn' ? 'ব্র্যান্ড নাম (বাংলা)' : 'Brand Name (Bengali)'}
            </label>
            <input
              type="text"
              value={brandNameBn}
              onChange={(e) => setBrandNameBn(e.target.value)}
              placeholder="কাজঘর"
              className={inputCls}
              maxLength={80}
            />
          </div>
          <div>
            <label className={labelCls}>
              {lang === 'bn' ? 'ব্র্যান্ড নাম (English)' : 'Brand Name (English)'}
            </label>
            <input
              type="text"
              value={brandNameEn}
              onChange={(e) => setBrandNameEn(e.target.value)}
              placeholder="KajGhor"
              className={inputCls}
              maxLength={80}
            />
          </div>
        </div>
      </div>

      {/* Main Logo Section */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-2">
            <span className="text-[11px] font-medium text-slate-500">
              {t(lang, 'brandingPreviewLight')}
            </span>
            <div className="h-12 flex items-center">
              <BrandLogo lang={lang} branding={previewBranding} size="md" />
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 flex flex-col gap-2">
            <span className="text-[11px] font-medium text-slate-400">
              {t(lang, 'brandingPreviewDark')}
            </span>
            <div className="h-12 flex items-center dark">
              <BrandLogo lang={lang} branding={previewBranding} size="md" />
            </div>
          </div>
        </div>

        <div>
          <label className={labelCls}>{t(lang, 'brandingUploadLabel')}</label>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className={`${btnSecondaryCls} cursor-pointer`}>
              <Upload className="w-4 h-4" />
              {t(lang, 'brandingUploadBtn')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(e) => void handleFileChange(e, 'logo')}
                className="sr-only"
              />
            </label>
            {(logoDataUrl || logoUrl) && (
              <button
                type="button"
                onClick={() => {
                  setLogoDataUrl('');
                  setLogoUrl('');
                  setError('');
                  setSaved(false);
                }}
                className={btnSecondaryCls + ' !text-xs'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t(lang, 'brandingReset')}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className={labelCls}>{t(lang, 'brandingUrlLabel')}</label>
          <input
            type="url"
            value={logoUrl}
            onChange={(e) => {
              setLogoUrl(e.target.value);
              if (e.target.value.trim()) setLogoDataUrl('');
            }}
            placeholder="https://example.com/logo.png"
            className={inputCls}
            maxLength={500}
          />
        </div>
      </div>

      {/* Browser Favicon Section */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
            {t(lang, 'brandingFaviconTitle')}
          </h4>
          <span className="text-[11px] text-slate-500">{t(lang, 'brandingFaviconPreview')}</span>
        </div>

        {/* Mini browser tab preview */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-2.5 flex items-center gap-2">
          <div className="inline-flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 shadow-sm max-w-[240px]">
            <img
              src={previewFaviconSrc}
              alt="Favicon preview"
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-sm object-contain shrink-0"
            />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
              {siteTitle.trim() || `${(lang === 'bn' ? brandNameBn : brandNameEn).trim() || t(lang, 'brand')} — Dashboard`}
            </span>
          </div>
        </div>

        <div>
          <label className={labelCls}>{t(lang, 'brandingFaviconUploadLabel')}</label>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className={`${btnSecondaryCls} cursor-pointer`}>
              <Upload className="w-4 h-4" />
              {t(lang, 'brandingUploadBtn')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
                onChange={(e) => void handleFileChange(e, 'favicon')}
                className="sr-only"
              />
            </label>
            {(faviconDataUrl || faviconUrl) && (
              <button
                type="button"
                onClick={() => {
                  setFaviconDataUrl('');
                  setFaviconUrl('');
                  setError('');
                  setSaved(false);
                }}
                className={btnSecondaryCls + ' !text-xs'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t(lang, 'brandingFaviconReset')}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className={labelCls}>{t(lang, 'brandingFaviconUrlLabel')}</label>
          <input
            type="url"
            value={faviconUrl}
            onChange={(e) => {
              setFaviconUrl(e.target.value);
              if (e.target.value.trim()) setFaviconDataUrl('');
            }}
            placeholder="https://example.com/favicon.png"
            className={inputCls}
            maxLength={500}
          />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={busy} className={btnPrimaryCls}>
          {t(lang, 'save')}
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <Check className="w-3.5 h-3.5" />
            {t(lang, 'brandingSaved')}
          </span>
        )}
      </div>
    </form>
  );
}

