import React from 'react';
import {
  Building2,
  Plus,
  LogIn,
  Copy,
  Check,
  ArrowRight,
  Globe,
  Moon,
  Sun,
  LogOut,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { formatAccountIdentifier, isPermissionDeniedError, logOutUser } from '../lib/supabase';
import { createCompanyWorkspace, deleteCompany, isPlatformOwnerEmail, joinCompanyBySlug } from '../lib/store';
import { buildCompanyUrl, slugifyCompany } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';
import { BrandingSettingsPanel } from './BrandingSettingsPanel';
import { Modal, EmptyState, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type { AppBranding, LangCode, ThemeMode, UserCompanyMembership } from '../types';

export function CompanyHubView({
  lang,
  theme,
  branding,
  user,
  memberships,
  onSelectCompany,
  onRefreshMemberships,
  onBrandingUpdated,
  onToggleLang,
  onToggleTheme,
}: {
  lang: LangCode;
  theme: ThemeMode;
  branding: AppBranding | null;
  user: {
    uid: string;
    email: string | null;
    phone?: string | null;
    displayName: string | null;
    photoURL: string | null;
  };
  memberships: UserCompanyMembership[];
  onSelectCompany: (m: UserCompanyMembership) => void;
  onRefreshMemberships: () => Promise<void>;
  onBrandingUpdated: (next: AppBranding) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const isSoftwareOwner = isPlatformOwnerEmail(user.email);
  const [brandingOpen, setBrandingOpen] = React.useState(false);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [industry, setIndustry] = React.useState('');
  const [joinCode, setJoinCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<UserCompanyMembership | null>(null);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) {
      setSlug(slugifyCompany(val));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const created = await createCompanyWorkspace({
        owner: user,
        name,
        slug: slug || name,
        industry,
      });
      setCreateOpen(false);
      setName('');
      setSlug('');
      setSlugTouched(false);
      setIndustry('');
      await onRefreshMemberships();
      onSelectCompany(created);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'SLUG_TAKEN') {
        setError(t(lang, 'slugTakenError'));
      } else if (msg === 'INVALID_COMPANY_SLUG') {
        setError(t(lang, 'invalidSlugError'));
      } else if (isPermissionDeniedError(err)) {
        setError(
          lang === 'bn'
            ? `${msg} — Supabase SQL Editor-এ আপডেট করা supabase/schema.sql স্ক্রিপ্টটি Run করুন।`
            : `${msg} — Please run the updated supabase/schema.sql script inside Supabase SQL Editor.`,
        );
      } else {
        setError(msg || 'Failed to create company.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const joined = await joinCompanyBySlug({ slug: joinCode, user });
      setJoinOpen(false);
      setJoinCode('');
      await onRefreshMemberships();
      onSelectCompany(joined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'COMPANY_NOT_FOUND') {
        setError(t(lang, 'companyNotFoundError'));
      } else if (isPermissionDeniedError(err)) {
        setError(
          lang === 'bn'
            ? `${msg} — Supabase SQL Editor-এ আপডেট করা supabase/schema.sql স্ক্রিপ্টটি Run করুন।`
            : `${msg} — Please run the updated supabase/schema.sql script inside Supabase SQL Editor.`,
        );
      } else {
        setError(msg || 'Failed to join company.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCompany = async () => {
    if (!deleteTarget) return;
    setError('');
    setBusy(true);
    try {
      await deleteCompany(deleteTarget.companyId);
      setDeleteTarget(null);
      await onRefreshMemberships();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const copyDirectUrl = async (m: UserCompanyMembership) => {
    const url = buildCompanyUrl(m.slug);
    await navigator.clipboard.writeText(url);
    setCopiedId(m.companyId);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const roleText = (r: string) =>
    r === 'admin' ? t(lang, 'roleAdmin') : r === 'manager' ? t(lang, 'roleManager') : t(lang, 'roleEmployee');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="flex items-center justify-between gap-6 px-6 lg:px-10 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <BrandLogo lang={lang} branding={branding} size="md" />

        <div className="flex items-center gap-2 shrink-0">
          {isSoftwareOwner && (
            <button
              type="button"
              onClick={() => setBrandingOpen(true)}
              className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}
            >
              <ImageIcon className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              <span className="hidden sm:inline">{t(lang, 'brandingButton')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-4 h-4" />
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void logOutUser()}
            className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}
          >
            <LogOut className="w-3.5 h-3.5" />
            {t(lang, 'switchAccount')}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 lg:p-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {formatAccountIdentifier(user.email)}
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold font-display text-slate-900 dark:text-white">
              {t(lang, 'hubTitle')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t(lang, 'hubSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setError('');
                setJoinOpen(true);
              }}
              className={btnSecondaryCls}
            >
              <LogIn className="w-4 h-4" />
              {t(lang, 'joinCompany')}
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setCreateOpen(true);
              }}
              className={btnPrimaryCls}
            >
              <Plus className="w-4 h-4" />
              {t(lang, 'createCompany')}
            </button>
          </div>
        </div>

        {memberships.length === 0 ? (
          <EmptyState
            title={t(lang, 'emptyHubTitle')}
            description={t(lang, 'emptyHubDesc')}
            actionLabel={t(lang, 'createCompany')}
            onAction={() => {
              setError('');
              setCreateOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {memberships.map((m) => (
              <div
                key={m.companyId}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-orange-400 dark:hover:border-orange-600 rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    {m.isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setDeleteTarget(m);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        title={t(lang, 'delete')}
                        aria-label={t(lang, 'delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                      {m.companyName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {roleText(m.role)} · <span className="font-mono">/{m.slug}</span>
                    </p>
                    {m.industry && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {m.industry}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void copyDirectUrl(m)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-orange-600 cursor-pointer"
                  >
                    {copiedId === m.companyId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        {t(lang, 'copied')}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {t(lang, 'copyLoginLink')}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCompany(m)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                  >
                    {t(lang, 'openPanel')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Modal
        open={createOpen}
        title={t(lang, 'createCompany')}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'companyName')} *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className={inputCls}
              placeholder="e.g. Alpha Tech Ltd"
              required
              maxLength={120}
            />
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'companySlug')} *</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugifyCompany(e.target.value));
              }}
              className={`${inputCls} font-mono`}
              placeholder="alpha-tech"
              required
              maxLength={48}
            />
            <p className="text-[11px] text-slate-500 mt-1">{t(lang, 'companySlugHint')}</p>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'companyIndustry')}</label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className={inputCls}
              placeholder="Agency, E-Commerce, Software..."
              maxLength={80}
            />
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button type="submit" disabled={busy} className={btnPrimaryCls}>
              {t(lang, 'createCompany')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={joinOpen}
        title={t(lang, 'joinCompany')}
        onClose={() => setJoinOpen(false)}
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'companySlug')} *</label>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(slugifyCompany(e.target.value))}
              className={`${inputCls} font-mono`}
              placeholder="alpha-tech"
              required
            />
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setJoinOpen(false)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button type="submit" disabled={busy} className={btnPrimaryCls}>
              {t(lang, 'joinCompany')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={brandingOpen}
        title={t(lang, 'brandingTitle')}
        onClose={() => setBrandingOpen(false)}
        maxWidth="max-w-xl"
      >
        <BrandingSettingsPanel
          lang={lang}
          currentUserUid={user.uid}
          currentUserEmail={user.email}
          branding={branding}
          onBrandingUpdated={onBrandingUpdated}
        />
      </Modal>
      <Modal
        open={Boolean(deleteTarget)}
        title={lang === 'bn' ? 'কোম্পানি মুছে ফেলবেন?' : 'Delete Company?'}
        onClose={() => setDeleteTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'bn'
              ? `"${deleteTarget?.companyName}" কোম্পানি এবং এর ভেতরের সব টাস্ক, কর্মী ও তথ্য স্থায়ীভাবে মুছে যাবে।`
              : `This will permanently delete "${deleteTarget?.companyName}" and all its tasks, members, and records.`}
          </p>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDeleteCompany()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {t(lang, 'delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
