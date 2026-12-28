import React from 'react';
import {
  ShieldCheck,
  Building2,
  Users,
  CheckCircle2,
  XCircle,
  Search,
  Edit3,
  Trash2,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Palette,
  Globe,
  Moon,
  Sun,
  LogOut,
  Power,
  AlertCircle,
  Copy,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import {
  fetchPlatformCompanies,
  fetchPlatformOwners,
  platformDeleteCompany,
  platformUpdateCompany,
} from '../lib/store';
import { changeOwnPassword, formatAccountIdentifier, logOutUser } from '../lib/supabase';
import { buildCompanyUrl, formatTimestamp, slugifyCompany } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';
import { BrandingSettingsPanel } from './BrandingSettingsPanel';
import { Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  AppBranding,
  LangCode,
  PlatformCompanySummary,
  PlatformOwnerSummary,
  ThemeMode,
  UserCompanyMembership,
} from '../types';

export function SuperAdminView({
  lang,
  theme,
  branding,
  user,
  initialTab = 'companies',
  onBackToHub,
  onEnterCompany,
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
  initialTab?: 'companies' | 'owners' | 'branding' | 'security';
  onBackToHub: () => void;
  onEnterCompany: (m: UserCompanyMembership) => void;
  onBrandingUpdated: (next: AppBranding) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [tab, setTab] = React.useState<'companies' | 'owners' | 'branding' | 'security'>(initialTab);
  const [companies, setCompanies] = React.useState<PlatformCompanySummary[]>([]);
  const [owners, setOwners] = React.useState<PlatformOwnerSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [schemaMissing, setSchemaMissing] = React.useState(false);

  // Owner password change state
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [pwBusy, setPwBusy] = React.useState(false);
  const [pwError, setPwError] = React.useState('');
  const [pwSuccess, setPwSuccess] = React.useState('');

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'inactive'>('all');
  const [ownerFilterUid, setOwnerFilterUid] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Edit company modal
  const [editTarget, setEditTarget] = React.useState<PlatformCompanySummary | null>(null);
  const [edName, setEdName] = React.useState('');
  const [edSlug, setEdSlug] = React.useState('');
  const [edIndustry, setEdIndustry] = React.useState('');
  const [edActive, setEdActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [modalError, setModalError] = React.useState('');

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = React.useState<PlatformCompanySummary | null>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError('');
    setSchemaMissing(false);
    try {
      const [cmpList, ownList] = await Promise.all([
        fetchPlatformCompanies(),
        fetchPlatformOwners(),
      ]);
      setCompanies(cmpList);
      setOwners(ownList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'PLATFORM_SCHEMA_MISSING') {
        setSchemaMissing(true);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const totalCompanies = companies.length;
  const activeCompanies = companies.filter((c) => c.isActive).length;
  const inactiveCompanies = totalCompanies - activeCompanies;
  const totalOwners = owners.length;
  const totalEmployees = companies.reduce((sum, c) => sum + c.memberCount, 0);

  const filteredCompanies = companies.filter((c) => {
    if (ownerFilterUid && c.ownerUid !== ownerFilterUid) return false;
    if (statusFilter === 'active' && !c.isActive) return false;
    if (statusFilter === 'inactive' && c.isActive) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      c.ownerName.toLowerCase().includes(q) ||
      c.ownerEmail.toLowerCase().includes(q) ||
      c.ownerPhone.toLowerCase().includes(q) ||
      c.industry.toLowerCase().includes(q)
    );
  });

  const filteredOwners = owners.filter((o) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.ownerName.toLowerCase().includes(q) ||
      o.ownerEmail.toLowerCase().includes(q) ||
      o.ownerPhone.toLowerCase().includes(q)
    );
  });

  const ownerFilterName = ownerFilterUid
    ? owners.find((o) => o.ownerUid === ownerFilterUid)?.ownerName || ''
    : '';

  const openEdit = (c: PlatformCompanySummary) => {
    setEditTarget(c);
    setEdName(c.name);
    setEdSlug(c.slug);
    setEdIndustry(c.industry);
    setEdActive(c.isActive);
    setModalError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    setModalError('');
    try {
      await platformUpdateCompany({
        companyId: editTarget.companyId,
        name: edName,
        slug: edSlug,
        industry: edIndustry,
        isActive: edActive,
      });
      setEditTarget(null);
      await loadAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'SLUG_TAKEN') {
        setModalError(t(lang, 'slugTakenError'));
      } else if (msg === 'INVALID_COMPANY_SLUG') {
        setModalError(t(lang, 'invalidSlugError'));
      } else {
        setModalError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c: PlatformCompanySummary) => {
    setError('');
    try {
      await platformUpdateCompany({
        companyId: c.companyId,
        name: c.name,
        slug: c.slug,
        industry: c.industry,
        isActive: !c.isActive,
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setModalError('');
    try {
      await platformDeleteCompany(deleteTarget.companyId);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleEnter = (c: PlatformCompanySummary) => {
    onEnterCompany({
      companyId: c.companyId,
      companyName: c.name,
      slug: c.slug,
      industry: c.industry,
      role: 'admin',
      designation: 'Software Owner',
      isActive: c.isActive,
      isOwner: c.ownerUid === user.uid,
    });
  };

  const copyUrl = async (c: PlatformCompanySummary) => {
    await navigator.clipboard.writeText(buildCompanyUrl(c.slug));
    setCopiedId(c.companyId);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (!user.email) {
      setPwError(lang === 'bn' ? 'মালিকের ইমেইল পাওয়া যায়নি।' : 'Owner email not found.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'
          : 'New password must be at least 8 characters long.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মিলছে না।'
          : 'New password and confirm password do not match.',
      );
      return;
    }
    setPwBusy(true);
    try {
      await changeOwnPassword(user.email, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(
        lang === 'bn'
          ? 'আপনার মালিক অ্যাকাউন্টের পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।'
          : 'Your owner account password has been updated successfully.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'WRONG_CURRENT_PASSWORD') {
        setPwError(
          lang === 'bn' ? 'বর্তমান পাসওয়ার্ড সঠিক নয়।' : 'Current password is incorrect.',
        );
      } else if (msg === 'WEAK_PASSWORD') {
        setPwError(
          lang === 'bn'
            ? 'নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'
            : 'New password must be at least 8 characters long.',
        );
      } else {
        setPwError(msg);
      }
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-5 lg:px-10 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4 min-w-0">
          <BrandLogo lang={lang} branding={branding} size="md" />
          <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-slate-200 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <span className="text-sm font-semibold whitespace-nowrap">
              {lang === 'bn' ? 'সফটওয়্যার মালিক প্যানেল' : 'Platform Owner Console'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToHub}
            className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {lang === 'bn' ? 'আমার কোম্পানি' : 'My Companies'}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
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
            <span className="hidden sm:inline">{t(lang, 'logout')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-5 lg:p-8 space-y-6">
        {/* Heading + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {formatAccountIdentifier(user.email)}
            </p>
            <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সফটওয়্যার মালিক নিয়ন্ত্রণ প্যানেল' : 'Platform Owner Control Panel'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'সকল কোম্পানি, নিবন্ধিত মালিক/ব্যবহারকারী, সক্রিয় ও নিষ্ক্রিয় অবস্থা এবং সফটওয়্যারের টাইটেল, লোগো ও ফ্যাভিকন এখান থেকে পরিচালনা করুন।'
                : 'Manage all registered companies, owners, active status, and global software title, logo, and favicon.'}
            </p>
          </div>
          {tab !== 'branding' && tab !== 'security' && (
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className={btnSecondaryCls + ' !text-xs self-start sm:self-auto'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('companies')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'companies'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            {lang === 'bn' ? 'কোম্পানিসমূহ' : 'Companies'}
          </button>
          <button
            type="button"
            onClick={() => setTab('owners')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'owners'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            {lang === 'bn' ? 'মালিক / ইউজার তালিকা' : 'Company Owners'}
          </button>
          <button
            type="button"
            onClick={() => setTab('branding')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'branding'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4" />
            {lang === 'bn' ? 'টাইটেল, লোগো ও ফ্যাভিকন' : 'Title, Logo & Favicon'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPwError('');
              setPwSuccess('');
              setTab('security');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'security'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            {lang === 'bn' ? 'পাসওয়ার্ড ও নিরাপত্তা' : 'Password & Security'}
          </button>
        </div>

        {/* Summary KPIs */}
        {tab !== 'branding' && tab !== 'security' && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
              <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট কোম্পানি' : 'Total Companies'}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : totalCompanies}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
              <p className="text-xs text-slate-500">{lang === 'bn' ? 'সক্রিয় কোম্পানি' : 'Active Companies'}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {loading ? '—' : activeCompanies}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
              <p className="text-xs text-slate-500">{lang === 'bn' ? 'নিষ্ক্রিয় কোম্পানি' : 'Inactive Companies'}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                {loading ? '—' : inactiveCompanies}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1">
              <p className="text-xs text-slate-500">{lang === 'bn' ? 'কোম্পানি মালিক (ইউজার)' : 'Owners (Users)'}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-orange-600 dark:text-orange-400">
                {loading ? '—' : totalOwners}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1 col-span-2 md:col-span-1">
              <p className="text-xs text-slate-500">{lang === 'bn' ? 'মোট কর্মী' : 'Total Employees'}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : totalEmployees}
              </p>
            </div>
          </div>
        )}

        {schemaMissing && tab !== 'branding' && tab !== 'security' && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'সকল কোম্পানি ও মালিকদের তথ্য দেখার জন্য Supabase SQL Editor-এ আপডেট করা supabase/schema.sql ফাইলটি একবার রান করুন এবং তারপর "রিফ্রেশ" বাটনে ক্লিক করুন।'
                : 'To load all companies and owner accounts, run the updated supabase/schema.sql once in Supabase SQL Editor and click Refresh.'}
            </span>
          </div>
        )}

        {error && tab !== 'branding' && tab !== 'security' && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Companies Tab */}
        {tab === 'companies' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'কোম্পানি, slug বা মালিকের ইমেইল খুঁজুন...' : 'Search company, slug, or owner...'}
                  className={`${inputCls} pl-9`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ownerFilterUid && (
                  <button
                    type="button"
                    onClick={() => setOwnerFilterUid(null)}
                    className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}
                  >
                    {ownerFilterName || (lang === 'bn' ? 'নির্দিষ্ট মালিক' : 'Filtered owner')} ×
                  </button>
                )}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  className={`${inputCls} !w-auto !py-2 !text-xs`}
                >
                  <option value="all">{lang === 'bn' ? 'সব অবস্থা' : 'All Status'}</option>
                  <option value="active">{lang === 'bn' ? 'শুধু সক্রিয়' : 'Active Only'}</option>
                  <option value="inactive">{lang === 'bn' ? 'শুধু নিষ্ক্রিয়' : 'Inactive Only'}</option>
                </select>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">{lang === 'bn' ? 'কোম্পানি' : 'Company'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'মালিক (User)' : 'Owner'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'কর্মী' : 'Members'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        {t(lang, 'loading')}
                      </td>
                    </tr>
                  ) : filteredCompanies.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        {t(lang, 'noData')}
                      </td>
                    </tr>
                  ) : (
                    filteredCompanies.map((c) => (
                      <tr key={c.companyId}>
                        <td className="py-3 px-4">
                          <div className="space-y-0.5 min-w-[160px]">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</p>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                              <span>/{c.slug}</span>
                              <button
                                type="button"
                                onClick={() => void copyUrl(c)}
                                className="text-slate-400 hover:text-orange-600 cursor-pointer"
                                title={t(lang, 'copyLoginLink')}
                              >
                                {copiedId === c.companyId ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            {c.industry && <p className="text-[11px] text-slate-400">{c.industry}</p>}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-0.5 min-w-[150px]">
                            <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{c.ownerName}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {formatAccountIdentifier(c.ownerEmail) || c.ownerPhone || '—'}
                            </p>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {c.activeMemberCount}/{c.memberCount}
                          <span className="block text-[11px] text-slate-400 font-sans">
                            {c.taskCount} {lang === 'bn' ? 'টাস্ক' : 'tasks'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {c.isActive ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                              <XCircle className="w-3.5 h-3.5" />
                              {lang === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEnter(c)}
                              className={btnPrimaryCls + ' !py-1.5 !px-2.5 !text-xs whitespace-nowrap'}
                            >
                              {lang === 'bn' ? 'ঢুকে দেখুন' : 'Open'}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(c)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                              title={c.isActive ? (lang === 'bn' ? 'নিষ্ক্রিয় করুন' : 'Deactivate') : (lang === 'bn' ? 'সক্রিয় করুন' : 'Activate')}
                              aria-label={c.isActive ? 'Deactivate' : 'Activate'}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-orange-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              title={t(lang, 'edit')}
                              aria-label={t(lang, 'edit')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setModalError('');
                                setDeleteTarget(c);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              title={t(lang, 'delete')}
                              aria-label={t(lang, 'delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Owners Tab */}
        {tab === 'owners' && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'মালিকের নাম, ইমেইল বা ফোন খুঁজুন...' : 'Search owner name, email, or phone...'}
                className={`${inputCls} pl-9`}
              />
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">{lang === 'bn' ? 'মালিকের নাম ও যোগাযোগ' : 'Owner'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'কোম্পানি' : 'Companies'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'মোট কর্মী' : 'Employees'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="py-3 px-4">{lang === 'bn' ? 'শেষ লগইন' : 'Last Login'}</th>
                    <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        {t(lang, 'loading')}
                      </td>
                    </tr>
                  ) : filteredOwners.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        {t(lang, 'noData')}
                      </td>
                    </tr>
                  ) : (
                    filteredOwners.map((o) => (
                      <tr key={o.ownerUid}>
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">{o.ownerName}</p>
                            <p className="text-xs font-mono text-slate-500">
                              {[formatAccountIdentifier(o.ownerEmail), o.ownerPhone].filter(Boolean).join(' · ') || '—'}
                            </p>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums">
                          {o.activeCompanyCount}/{o.companyCount}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums">{o.totalEmployees}</td>
                        <td className="py-3 px-4 text-xs">
                          {o.isActive ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                              <XCircle className="w-3.5 h-3.5" />
                              {lang === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                          {o.lastSignInAt ? formatTimestamp(o.lastSignInAt, lang) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setOwnerFilterUid(o.ownerUid);
                              setSearch('');
                              setTab('companies');
                            }}
                            className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs whitespace-nowrap'}
                          >
                            {lang === 'bn' ? 'কোম্পানি দেখুন' : 'View Companies'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Branding Tab */}
        {tab === 'branding' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 max-w-2xl">
            <BrandingSettingsPanel
              lang={lang}
              currentUserUid={user.uid}
              currentUserEmail={user.email}
              branding={branding}
              onBrandingUpdated={onBrandingUpdated}
            />
          </div>
        )}

        {/* Security & Password Change Tab */}
        {tab === 'security' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 max-w-xl space-y-5">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                {lang === 'bn' ? 'মালিক অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তন' : 'Change Owner Password'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? `ইমেইল: ${formatAccountIdentifier(user.email)}। নিরাপত্তার জন্য পাসওয়ার্ড পরিবর্তনের আগে আপনার বর্তমান পাসওয়ার্ড যাচাই করা হবে।`
                  : `Account: ${formatAccountIdentifier(user.email)}. Your current password is verified before updating.`}
              </p>
            </div>

            {pwError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwError}</span>
              </div>
            )}

            {pwSuccess && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwSuccess}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className={labelCls}>
                  {lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current Password'} *
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={`${inputCls} pr-10`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                  >
                    {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  {lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'New Password (min 8 characters)'} *
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`${inputCls} pr-10`}
                    minLength={8}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showNewPw ? 'Hide password' : 'Show password'}
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  {lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'} *
                </label>
                <input
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputCls}
                  minLength={8}
                  maxLength={128}
                  required
                />
              </div>

              <button type="submit" disabled={pwBusy} className={btnPrimaryCls}>
                <KeyRound className="w-4 h-4" />
                {pwBusy
                  ? lang === 'bn'
                    ? 'আপডেট হচ্ছে...'
                    : 'Updating...'
                  : lang === 'bn'
                    ? 'পাসওয়ার্ড পরিবর্তন করুন'
                    : 'Update Password'}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'bn' ? 'মালিক প্যানেলের গোপন লিংক' : 'Private Owner Panel URL'}
              </p>
              <p className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 break-all">
                {`${window.location.origin}/owner`}
              </p>
              <p className="text-[11px] text-slate-500">
                {lang === 'bn'
                  ? 'এই লিংকটি সাধারণ কোনো ইউজার বা কর্মীর হেডারে দেখানো হয় না। বুকমার্ক করে রাখুন।'
                  : 'This URL is not shown in the regular user header. Bookmark it for quick access.'}
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Edit Company Modal */}
      <Modal
        open={Boolean(editTarget)}
        title={lang === 'bn' ? 'কোম্পানি সম্পাদনা' : 'Edit Company'}
        onClose={() => setEditTarget(null)}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'companyName')} *</label>
            <input
              type="text"
              value={edName}
              onChange={(e) => setEdName(e.target.value)}
              className={inputCls}
              required
              maxLength={120}
            />
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'companySlug')} *</label>
            <input
              type="text"
              value={edSlug}
              onChange={(e) => setEdSlug(slugifyCompany(e.target.value))}
              className={`${inputCls} font-mono`}
              required
              maxLength={64}
            />
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'companyIndustry')}</label>
            <input
              type="text"
              value={edIndustry}
              onChange={(e) => setEdIndustry(e.target.value)}
              className={inputCls}
              maxLength={80}
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={edActive}
              onChange={(e) => setEdActive(e.target.checked)}
            />
            <span>{lang === 'bn' ? 'কোম্পানি সক্রিয় রাখুন' : 'Keep company active'}</span>
          </label>
          {modalError && <p className="text-xs text-red-600 dark:text-red-400">{modalError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>
              {t(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Company Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title={lang === 'bn' ? 'কোম্পানি মুছে ফেলবেন?' : 'Delete Company?'}
        onClose={() => setDeleteTarget(null)}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? `"${deleteTarget?.name}" কোম্পানি এবং এর ভেতরের সব কর্মী, টাস্ক ও তথ্য স্থায়ীভাবে মুছে যাবে।`
              : `This will permanently delete "${deleteTarget?.name}" and all its members, tasks, and records.`}
          </p>
          {modalError && <p className="text-xs text-red-600 dark:text-red-400">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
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
