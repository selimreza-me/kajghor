import React from 'react';
import {
  Globe,
  Moon,
  Sun,
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Lock,
  ArrowLeft,
} from 'lucide-react';
import { signInWithIdentifier } from '../lib/supabase';
import { pickText } from '../lib/i18n';
import type { AppBranding, CompanySlugRecord, LangCode, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { inputCls, labelCls } from './ui';

export function EmployeeLoginView({
  lang,
  theme,
  branding,
  slug,
  targetCompany,
  companyLoading,
  onGoToOwnerPortal,
  onToggleLang,
  onToggleTheme,
}: {
  lang: LangCode;
  theme: ThemeMode;
  branding: AppBranding | null;
  slug: string;
  targetCompany: CompanySlugRecord | null;
  companyLoading: boolean;
  onGoToOwnerPortal: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  const mapAuthError = (raw: string): string => {
    if (raw === 'INVALID_EMAIL') {
      return pickText(lang, 'সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.');
    }
    if (raw === 'INVALID_PHONE') {
      return pickText(
        lang,
        'সঠিক ফোন নম্বর লিখুন (যেমন: 017XXXXXXXX)।',
        'Please enter a valid phone number (e.g. 017XXXXXXXX).',
      );
    }
    if (raw.toLowerCase().includes('invalid login credentials')) {
      return pickText(
        lang,
        'ইমেইল/ফোন নম্বর অথবা পাসওয়ার্ড সঠিক নয়। অ্যাডমিনের দেওয়া তথ্যটি পুনরায় যাচাই করুন।',
        'Incorrect email/phone or password. Please check the credentials given by your admin.',
      );
    }
    if (raw.toLowerCase().includes('email not confirmed')) {
      return pickText(
        lang,
        'অ্যাকাউন্টটি এখনো সক্রিয় হয়নি। অনুগ্রহ করে কোম্পানির অ্যাডমিনের সাথে যোগাযোগ করুন।',
        'Your account is not confirmed yet. Please contact your company admin.',
      );
    }
    return raw;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithIdentifier(identifier, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(mapAuthError(msg));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="flex items-center justify-between gap-4 px-6 lg:px-10 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <BrandLogo lang={lang} branding={branding} size="sm" />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-7 sm:p-8 space-y-6">
            {/* Company Identity Header */}
            <div className="text-center space-y-3">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-orange-600 text-white flex items-center justify-center shadow-sm">
                <Building2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  {pickText(lang, 'কর্মী পোর্টাল লগইন', 'Employee Portal')}
                </p>
                <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
                  {targetCompany ? targetCompany.name : companyLoading ? pickText(lang, 'লোড হচ্ছে...', 'Loading...') : slug}
                </h1>
                <p className="text-xs font-mono text-slate-400">/{slug}</p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'আপনার কোম্পানির অ্যাডমিনের দেওয়া ইমেইল/ফোন নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন।',
                  'Sign in using the email/phone and password provided by your company admin.',
                )}
              </p>
            </div>

            {!companyLoading && !targetCompany && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {pickText(
                    lang,
                    'এই লিংকের কোনো সক্রিয় কোম্পানি পাওয়া যায়নি। আপনার অ্যাডমিনের দেওয়া সঠিক লগইন লিংকটি ব্যবহার করুন।',
                    'No active company was found for this link. Please check the URL provided by your admin.',
                  )}
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={labelCls}>
                  {pickText(lang, 'ইমেইল অথবা ফোন নম্বর', 'Email or Phone Number')}
                </label>
                <input
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={inputCls}
                  placeholder={pickText(lang, 'name@company.com অথবা 017XXXXXXXX', 'name@company.com or 017XXXXXXXX')}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>{pickText(lang, 'পাসওয়ার্ড', 'Password')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputCls} pr-10`}
                    placeholder="••••••••"
                    minLength={6}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {busy
                  ? pickText(lang, 'লগইন হচ্ছে...', 'Signing in...')
                  : pickText(lang, 'কর্মী হিসেবে লগইন করুন', 'Sign In as Employee')}
              </button>
            </form>

            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
              {pickText(
                lang,
                'লগইন তথ্য বা পাসওয়ার্ড না থাকলে আপনার কোম্পানির অ্যাডমিনের সাথে যোগাযোগ করুন।',
                'Need login details or a password reset? Contact your company admin.',
              )}
            </p>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={onGoToOwnerPortal}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-orange-600 dark:text-slate-400 dark:hover:text-orange-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {pickText(lang, 'কোম্পানির মালিক/অ্যাডমিন লগইন পেজে যান', 'Go to Company Owner / Admin Portal')}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
