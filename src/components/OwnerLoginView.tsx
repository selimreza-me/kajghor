import React from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Globe,
  Moon,
  Sun,
  LogOut,
  ArrowLeft,
} from 'lucide-react';
import { supabase, formatAccountIdentifier } from '../lib/supabase';
import { pickText } from '../lib/i18n';
import { BrandLogo } from './BrandLogo';
import { inputCls, labelCls } from './ui';
import type { AppBranding, LangCode, ThemeMode } from '../types';

export function OwnerLoginView({
  lang,
  theme,
  branding,
  unauthorizedEmail,
  onSignOut,
  onGoHome,
  onToggleLang,
  onToggleTheme,
}: {
  lang: LangCode;
  theme: ThemeMode;
  branding: AppBranding | null;
  unauthorizedEmail?: string | null;
  onSignOut?: () => void;
  onGoHome: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(pickText(lang, 'সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.'));
      return;
    }
    setBusy(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (authErr) {
        if (authErr.message.toLowerCase().includes('invalid login credentials')) {
          setError(
            pickText(
              lang,
              'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
              'Incorrect email or password.',
            ),
          );
        } else if (authErr.message.toLowerCase().includes('email not confirmed')) {
          setError(
            pickText(
              lang,
              'ইমেইলটি এখনো ভেরিফাই করা হয়নি। Supabase থেকে ইমেইলটি ভেরিফাই করুন।',
              'This email address is not verified yet. Please confirm it in Supabase.',
            ),
          );
        } else {
          setError(authErr.message);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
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
            <div className="text-center space-y-3">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-orange-50 dark:bg-orange-600/15 border border-orange-200 dark:border-orange-500/30 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  {pickText(lang, 'সংরক্ষিত প্রবেশাধিকার', 'Restricted Access')}
                </p>
                <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
                  {pickText(lang, 'সফটওয়্যার মালিক লগইন', 'Software Owner Login')}
                </h1>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'এই প্যানেলটি শুধুমাত্র সফটওয়্যারের মালিকের জন্য সংরক্ষিত। আপনার মালিক ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।',
                  'This console is strictly reserved for the software owner. Sign in with your verified owner email and password.',
                )}
              </p>
            </div>

            {unauthorizedEmail ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-200 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <span>
                    {pickText(
                      lang,
                      `আপনি বর্তমানে "${formatAccountIdentifier(unauthorizedEmail)}" অ্যাকাউন্ট দিয়ে লগইন আছেন, যার মালিক প্যানেলে প্রবেশের অনুমতি নেই। অনুগ্রহ করে লগআউট করে মালিকের অ্যাকাউন্ট দিয়ে লগইন করুন।`,
                      `You are currently signed in as "${formatAccountIdentifier(unauthorizedEmail)}", which does not have owner access. Please sign out and sign in with the authorized owner account.`,
                    )}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    {pickText(lang, 'লগআউট করে অন্য অ্যাকাউন্টে যান', 'Sign Out & Switch Account')}
                  </button>
                  <button
                    type="button"
                    onClick={onGoHome}
                    className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {pickText(lang, 'মূল পেজে ফিরে যান', 'Return to Home')}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/80 text-xs text-red-700 dark:text-red-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className={labelCls}>
                    {pickText(lang, 'মালিকের ইমেইল', 'Owner Email')}
                  </label>
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                    placeholder="owner@example.com"
                    required
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    {pickText(lang, 'পাসওয়ার্ড', 'Password')}
                  </label>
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
                    ? pickText(lang, 'যাচাই হচ্ছে...', 'Verifying...')
                    : pickText(lang, 'মালিক প্যানেলে প্রবেশ করুন', 'Sign In to Owner Panel')}
                </button>
              </form>
            )}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-orange-600 dark:text-slate-400 dark:hover:text-orange-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {pickText(lang, 'মূল সাইটে ফিরে যান', 'Back to Main Site')}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
