import React from 'react';
import { Lock, ExternalLink, Download, FileText, AlertTriangle, ArrowLeft } from 'lucide-react';
import { fetchPublicShare, unlockPublicShare } from '../lib/store';
import { hashSharePassword, safeDownloadDataUrl, safeHttpUrl } from '../lib/supabase';
import { formatDhakaDateTime } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';
import { btnPrimaryCls, btnSecondaryCls, inputCls } from './ui';
import type { AppBranding, LangCode, PublicShare } from '../types';

export function PublicShareView({
  token,
  lang,
  branding,
  onExit,
}: {
  token: string;
  lang: LangCode;
  branding: AppBranding | null;
  onExit: () => void;
}) {
  const [loading, setLoading] = React.useState(true);
  const [share, setShare] = React.useState<PublicShare | null>(null);
  const [error, setError] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [unlocked, setUnlocked] = React.useState(false);
  const [pwError, setPwError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicShare(token)
      .then((res) => {
        if (!active) return;
        if (!res || !res.isActive) {
          setError(t(lang, 'shareNotFound'));
        } else if (res.isExpired || (res.expiresAt && new Date(res.expiresAt).getTime() < Date.now())) {
          setError(t(lang, 'shareExpired'));
        } else {
          setShare(res);
          const needsPw = Boolean(res.requiresPassword || res.passwordHash);
          setUnlocked(!needsPw);
        }
      })
      .catch(() => {
        if (active) setError(t(lang, 'shareLoadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, lang]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!share) return;
    setPwError('');
    try {
      const unlockedShare = await unlockPublicShare(token, password);
      if (unlockedShare) {
        setShare(unlockedShare);
        setUnlocked(true);
      } else {
        setPwError(t(lang, 'shareWrongPassword'));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'SHARE_UNLOCK_SCHEMA_MISSING' && share.passwordHash && share.salt) {
        const h = await hashSharePassword(password, share.salt);
        if (h === share.passwordHash) {
          setUnlocked(true);
        } else {
          setPwError(t(lang, 'shareWrongPassword'));
        }
      } else {
        setPwError(t(lang, 'shareWrongPassword'));
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <BrandLogo lang={lang} branding={branding} size="sm" />
          <button type="button" onClick={onExit} className={btnSecondaryCls}>
            <ArrowLeft className="w-4 h-4" />
            {t(lang, 'backToApp')}
          </button>
        </div>

        {loading && <p className="text-sm text-slate-500">{t(lang, 'loading')}</p>}

        {!loading && error && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && share && !unlocked && (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-semibold">{share.title}</h1>
                <p className="text-xs text-slate-500">{t(lang, 'shareProtectedDesc')}</p>
              </div>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t(lang, 'sharePasswordPlaceholder')}
              className={inputCls}
              required
            />
            {pwError && <p className="text-xs text-red-600 dark:text-red-400">{pwError}</p>}
            <button type="submit" className={btnPrimaryCls}>
              {t(lang, 'shareUnlock')}
            </button>
          </form>
        )}

        {!loading && share && unlocked && (
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {share.itemType.toUpperCase()}
                {share.expiresAt ? ` · ${t(lang, 'shareExpiryPrefix')}: ${formatDhakaDateTime(share.expiresAt, lang)}` : ''}
              </p>
              <h1 className="text-xl font-semibold mt-1">{share.title}</h1>
            </div>

            {share.itemType === 'link' && share.urlOrContent && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-sm font-mono break-all text-slate-700 dark:text-slate-300">
                  {share.urlOrContent}
                </p>
                <a
                  href={safeHttpUrl(share.urlOrContent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnPrimaryCls}
                >
                  <ExternalLink className="w-4 h-4" />
                  {t(lang, 'shareOpenLink')}
                </a>
              </div>
            )}

            {share.itemType === 'note' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 whitespace-pre-wrap text-sm leading-relaxed">
                {share.urlOrContent}
              </div>
            )}

            {share.itemType === 'file' && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-orange-600" />
                  <span className="text-sm font-medium">{share.fileName || 'Shared File'}</span>
                </div>
                {share.fileDataUrl && safeDownloadDataUrl(share.fileDataUrl) !== '#' && (
                  <a
                    href={safeDownloadDataUrl(share.fileDataUrl)}
                    download={share.fileName || 'download'}
                    className={btnPrimaryCls}
                  >
                    <Download className="w-4 h-4" />
                    {t(lang, 'shareDownloadFile')}
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
