import React from 'react';
import {
  Globe,
  Moon,
  Sun,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { signInWithIdentifier, signUpWithIdentifier } from '../lib/supabase';
import { slugifyCompany } from '../lib/dhaka';
import { t, pickText } from '../lib/i18n';
import type { AppBranding, LangCode, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { inputCls, labelCls } from './ui';

export function LoginView({
  lang,
  theme,
  branding,
  onSelectSlug,
  onToggleLang,
  onToggleTheme,
}: {
  lang: LangCode;
  theme: ThemeMode;
  branding: AppBranding | null;
  onSelectSlug: (slug: string) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [mode, setMode] = React.useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = React.useState('');
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [slugInput, setSlugInput] = React.useState('');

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
        'ইমেইল/ফোন নম্বর অথবা পাসওয়ার্ড সঠিক নয়।',
        'Incorrect email/phone number or password.',
      );
    }
    if (raw.toLowerCase().includes('email not confirmed')) {
      return pickText(
        lang,
        'অ্যাকাউন্টটি এখনো কনফার্ম হয়নি। Supabase-এ Confirm email অপশনটি Off করুন অথবা ইমেইল ইনবক্স দেখুন।',
        'Account not confirmed yet. Turn off "Confirm email" in Supabase Auth or check your inbox.',
      );
    }
    if (raw.toLowerCase().includes('user already registered')) {
      return pickText(
        lang,
        'এই ইমেইল বা ফোন নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন ট্যাবে গিয়ে সাইন ইন করুন।',
        'This email or phone number is already registered. Please switch to Sign In.',
      );
    }
    return raw;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithIdentifier(identifier, password);
      } else {
        const res = await signUpWithIdentifier(identifier, password, fullName);
        if (!res.session) {
          setNotice(
            res.isPhone
              ? pickText(
                  lang,
                  'অ্যাকাউন্ট তৈরি হয়েছে! সাথে সাথে ফোন নম্বর দিয়ে লগইন করতে Supabase-এ "Confirm email" অপশনটি Off করে নিন।',
                  'Account created! Turn off "Confirm email" in Supabase Auth to sign in immediately with phone numbers.',
                )
              : pickText(
                  lang,
                  'অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলে পাঠানো কনফার্মেশন লিংকে ক্লিক করে লগইন করুন।',
                  'Account created! Please check your email and click the confirmation link before signing in.',
                ),
          );
          setMode('signin');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(mapAuthError(msg));
    } finally {
      setBusy(false);
    }
  };

  const handleSlugJump = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = slugifyCompany(slugInput);
    if (cleaned.length >= 2) {
      onSelectSlug(cleaned);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="flex items-center justify-between gap-6 px-6 lg:px-12 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <BrandLogo lang={lang} branding={branding} size="md" />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden items-stretch">
          <div className="lg:col-span-6 p-8 lg:p-10 flex flex-col justify-center gap-6">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 tracking-wide">
                {pickText(lang, 'কোম্পানির মালিক ও অ্যাডমিন পোর্টাল', 'Company Owner & Admin Portal')}
              </p>
              <h1 className="text-2xl lg:text-3xl font-bold font-display text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                {t(lang, 'loginTitle')}
              </h1>
              <p className="text-xs lg:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'আপনার নতুন কোম্পানি তৈরি ও পরিচালনার জন্য মালিক/অ্যাডমিন অ্যাকাউন্টে লগইন অথবা সাইন আপ করুন।',
                  'Sign in or create an owner account to add and manage your companies and team.',
                )}
              </p>
            </div>

            <div className="space-y-4">
              {/* Owner Sign in / Sign up tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                    setNotice('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pickText(lang, 'লগইন করুন', 'Sign In')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setNotice('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pickText(lang, 'নতুন অ্যাকাউন্ট', 'Create Account')}
                </button>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <div>
                    <label className={labelCls}>{pickText(lang, 'পূর্ণ নাম', 'Full Name')} *</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className={inputCls}
                      placeholder={pickText(lang, 'আপনার নাম লিখুন', 'Your full name')}
                      required
                    />
                  </div>
                )}
                <div>
                  <label className={labelCls}>
                    {pickText(lang, 'ইমেইল অথবা ফোন নম্বর', 'Email or Phone Number')} *
                  </label>
                  <input
                    type="text"
                    inputMode="email"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className={inputCls}
                    placeholder={pickText(
                      lang,
                      'name@company.com অথবা 017XXXXXXXX',
                      'name@company.com or 017XXXXXXXX',
                    )}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>{pickText(lang, 'পাসওয়ার্ড', 'Password')} *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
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
                  className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {busy
                    ? t(lang, 'signingIn')
                    : mode === 'signin'
                      ? pickText(lang, 'অ্যাডমিন লগইন করুন', 'Sign In')
                      : pickText(lang, 'মালিক অ্যাকাউন্ট খুলুন', 'Create Owner Account')}
                </button>
              </form>

              <form onSubmit={handleSlugJump} className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {pickText(
                    lang,
                    'আপনি কি কোনো কোম্পানির কর্মী? আপনার কোম্পানির কর্মী লগইন পেজে যান:',
                    'Are you an employee? Go to your company login page:',
                  )}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder={t(lang, 'loginSlugPlaceholder')}
                    className={`${inputCls} font-mono text-xs`}
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {t(lang, 'goBtn')}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[360px] lg:min-h-[520px] bg-gradient-to-br from-orange-50 via-white to-orange-100/80 dark:from-slate-900 dark:via-slate-900 dark:to-orange-950/50 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-6 lg:p-8 flex items-center justify-center overflow-hidden">
            <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-orange-400/15 dark:bg-orange-600/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 w-60 h-60 rounded-full bg-amber-400/15 dark:bg-orange-500/15 blur-3xl" />

            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-orange-900/5 dark:shadow-black/30 p-5 space-y-4 text-slate-900 dark:text-slate-100">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
                  <span className="text-xs font-semibold">
                    {pickText(lang, 'কোম্পানি পারফরম্যান্স ওভারভিউ', 'Company Performance Overview')}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  +24.8% ↑
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {pickText(lang, 'চলমান টাস্ক', 'Active Tasks')}
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">48</p>
                  <p className="text-[10px] text-orange-600 font-medium">86% on track</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {pickText(lang, 'উপস্থিতি', 'Attendance')}
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">96%</p>
                  <p className="text-[10px] text-emerald-600 font-medium">
                    {pickText(lang, 'সময়মতো', 'On time')}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {pickText(lang, 'কনটেন্ট', 'Content')}
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">18</p>
                  <p className="text-[10px] text-slate-500 font-medium">
                    {pickText(lang, 'এই মাসে', 'This month')}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 p-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {pickText(lang, 'মাসিক অগ্রগতি চার্ট', 'Monthly Team Growth')}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Jan – Jun</span>
                </div>
                <svg viewBox="0 0 320 96" className="w-full h-24 overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="kajghorAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ea580c" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#ea580c" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[20, 46, 72].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      y1={y}
                      x2="320"
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-700"
                      strokeWidth="1"
                      strokeDasharray="3 4"
                    />
                  ))}
                  <path
                    d="M0 78 C40 72, 60 54, 100 58 C140 62, 165 36, 210 38 C250 40, 275 18, 320 12 L320 92 L0 92 Z"
                    fill="url(#kajghorAreaGrad)"
                  />
                  <path
                    d="M0 78 C40 72, 60 54, 100 58 C140 62, 165 36, 210 38 C250 40, 275 18, 320 12"
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  {[
                    [0, 78],
                    [100, 58],
                    [210, 38],
                    [320, 12],
                  ].map(([cx, cy]) => (
                    <circle key={cx} cx={cx} cy={cy} r="4" fill="#fff" stroke="#ea580c" strokeWidth="2.5" />
                  ))}
                </svg>
              </div>

              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-7 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 p-3 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {pickText(lang, 'বিভাগীয় উৎপাদনশীলতা', 'Department Output')}
                  </span>
                  <div className="flex items-end justify-between gap-2 h-16 pt-1">
                    {[
                      { label: 'Dev', h: '88%', cls: 'bg-orange-600' },
                      { label: 'Mkt', h: '68%', cls: 'bg-slate-700 dark:bg-slate-500' },
                      { label: 'HR', h: '56%', cls: 'bg-orange-400' },
                      { label: 'Ops', h: '94%', cls: 'bg-emerald-500' },
                      { label: 'Sales', h: '76%', cls: 'bg-orange-500' },
                    ].map((bar) => (
                      <div key={bar.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <div className={`w-full rounded-t-md ${bar.cls}`} style={{ height: bar.h }} />
                        <span className="text-[9px] font-mono text-slate-500">{bar.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 p-3 flex flex-col justify-between items-center">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 self-start">
                    {pickText(lang, 'টাস্ক সম্পন্ন', 'Task Rate')}
                  </span>
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
                      <circle
                        cx="32"
                        cy="32"
                        r="24"
                        fill="none"
                        stroke="currentColor"
                        className="text-slate-200 dark:text-slate-700"
                        strokeWidth="7"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="24"
                        fill="none"
                        stroke="#ea580c"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray="150.8"
                        strokeDashoffset="33"
                      />
                    </svg>
                    <span className="absolute text-xs font-bold font-mono tabular-nums">78%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
