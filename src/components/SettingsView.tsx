import React from 'react';
import { Download, Check, Globe, Moon, Sun, Copy } from 'lucide-react';
import { saveCompanySettings, updateMemberProfile } from '../lib/store';
import { buildCompanyUrl } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  AttendanceRecord,
  CompanySettings,
  ContentItem,
  LangCode,
  LeaveRequest,
  Notice,
  TaskItem,
  ThemeMode,
  UserProfile,
} from '../types';

export function SettingsView({
  lang,
  theme,
  companyId,
  companySlug,
  profile,
  settings,
  tasks,
  contentItems,
  attendance,
  leaves,
  notices,
  onToggleLang,
  onToggleTheme,
  onRefresh,
  onCompanyRenamed,
}: {
  lang: LangCode;
  theme: ThemeMode;
  companyId: string;
  companySlug: string;
  profile: UserProfile;
  settings: CompanySettings;
  tasks: TaskItem[];
  contentItems: ContentItem[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  notices: Notice[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onRefresh: () => Promise<void>;
  onCompanyRenamed?: (newName: string) => void;
}) {
  const [fullName, setFullName] = React.useState(profile.fullName);
  const [phone, setPhone] = React.useState(profile.phone ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(profile.avatarUrl ?? '');
  const [profileSaved, setProfileSaved] = React.useState(false);
  const [profileError, setProfileError] = React.useState('');

  const [companyName, setCompanyName] = React.useState(settings.companyName);
  const [workStart, setWorkStart] = React.useState(settings.workStartTime);
  const [workEnd, setWorkEnd] = React.useState(settings.workEndTime);
  const [grace, setGrace] = React.useState(String(settings.lateGraceMinutes));
  const [halfHours, setHalfHours] = React.useState(String(settings.halfDayHours));
  const [offDays, setOffDays] = React.useState<number[]>(settings.weeklyOffDays ?? [5, 6]);
  const [orgSaved, setOrgSaved] = React.useState(false);
  const [orgError, setOrgError] = React.useState('');

  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const companyLoginUrl = buildCompanyUrl(companySlug);
  const copyLoginUrl = async () => {
    await navigator.clipboard.writeText(companyLoginUrl);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    try {
      await updateMemberProfile(companyId, profile.uid, {
        fullName: fullName.trim().slice(0, 120) || profile.fullName,
        phone,
        avatarUrl,
        preferredLang: lang,
        preferredTheme: theme,
      });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 2000);
      await onRefresh();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : String(err));
    }
  };

  const toggleOffDay = (day: number) => {
    setOffDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const saveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgError('');
    const cleanName = companyName.trim().slice(0, 120) || settings.companyName;
    try {
      await saveCompanySettings(companyId, {
        ...settings,
        companyName: cleanName,
        workStartTime: workStart,
        workEndTime: workEnd,
        lateGraceMinutes: Number(grace) || 15,
        halfDayHours: Number(halfHours) || 4.5,
        weeklyOffDays: offDays,
        timezone: 'Asia/Dhaka',
      });
      onCompanyRenamed?.(cleanName);
      setOrgSaved(true);
      window.setTimeout(() => setOrgSaved(false), 2000);
      await onRefresh();
    } catch (err) {
      setOrgError(err instanceof Error ? err.message : String(err));
    }
  };

  const downloadBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      timezone: 'Asia/Dhaka',
      companySettings: settings,
      tasks,
      contentItems,
      attendance,
      leaves,
      notices,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kajghor-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const weekdays = lang === 'bn'
    ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* My Profile */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-base font-semibold">{lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile'}</h3>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggleLang} className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}>
              <Globe className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <button type="button" onClick={onToggleTheme} className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}>
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
          </div>
        </div>

        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ফোন নম্বর' : 'Phone'}</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'প্রোফাইল ছবির লিংক' : 'Avatar URL'}</label>
            <input type="text" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className={inputCls} />
          </div>
          {profileError && (
            <p className="text-xs text-red-600 dark:text-red-400">{profileError}</p>
          )}
          <div className="flex items-center gap-3">
            <button type="submit" className={btnPrimaryCls}>{t(lang, 'save')}</button>
            {profileSaved && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                <Check className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'সংরক্ষিত হয়েছে' : 'Saved'}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Admin Organization Settings */}
      {profile.role === 'admin' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-semibold">{lang === 'bn' ? 'অফিস ও সময় অঞ্চল সেটিংস' : 'Organization & Office Hours'}</h3>
            <span className="text-xs font-mono text-slate-500">Asia/Dhaka</span>
          </div>

          <form onSubmit={saveOrg} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  {lang === 'bn' ? 'কর্মীদের লগইন লিংক' : 'Employee Login Link'}
                </p>
                <p className="text-xs font-mono text-orange-600 dark:text-orange-400 break-all">{companyLoginUrl}</p>
              </div>
              <button type="button" onClick={() => void copyLoginUrl()} className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}>
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? t(lang, 'copied') : t(lang, 'copyLoginLink')}
              </button>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'কোম্পানির নাম' : 'Company Name'}</label>
              <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputCls} required />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'শুরুর সময়' : 'Start Time'}</label>
                <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'শেষের সময়' : 'End Time'}</label>
                <input type="time" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'দেরি ছাড় (মিনিট)' : 'Late Grace (min)'}</label>
                <input type="number" min={0} max={240} value={grace} onChange={(e) => setGrace(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'হাফ-ডে (ঘন্টা)' : 'Half-day (hrs)'}</label>
                <input type="number" step="0.5" min={1} max={12} value={halfHours} onChange={(e) => setHalfHours(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'সাপ্তাহিক ছুটি' : 'Weekly Off Days'}</label>
              <div className="flex flex-wrap gap-2">
                {weekdays.map((day, idx) => {
                  const active = offDays.includes(idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleOffDay(idx)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
            {orgError && (
              <p className="text-xs text-red-600 dark:text-red-400">{orgError}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="submit" className={btnPrimaryCls}>{t(lang, 'save')}</button>
              <button type="button" onClick={downloadBackup} className={btnSecondaryCls}>
                <Download className="w-4 h-4" />
                {t(lang, 'downloadBackup')}
              </button>
              {orgSaved && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                  <Check className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'সেটিংস সংরক্ষিত' : 'Settings saved'}
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Beginner guide */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'সহজ ব্যবহার ও অনলাইনে পাবলিশ নির্দেশিকা' : 'Quick Setup & Publish Guide'}
        </h3>
        <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
          <li>
            {lang === 'bn'
              ? 'প্রথমবার ড্যাশবোর্ডে গিয়ে "নমুনা তথ্য যোগ করুন" বাটনে ক্লিক করলে ডিপার্টমেন্ট, টাস্ক ও নোটিশ স্বয়ংক্রিয়ভাবে তৈরি হবে।'
              : 'Click "Add Starter Workspace Data" on Dashboard to populate departments, tasks, and notices.'}
          </li>
          <li>
            {lang === 'bn'
              ? '"কর্মী ও টিম" পেজ থেকে আপনার টিম মেম্বারদের ইমেইল, পদবি ও রোল (Manager/Employee) যুক্ত করুন।'
              : 'Pre-register teammates with their email, designation, and role inside Employees.'}
          </li>
          <li>
            {lang === 'bn'
              ? 'বাইরের কাউকে ফাইল/লিংক দিতে "শেয়ার ও ফাইল" পেজ থেকে Password ও মেয়াদ দিয়ে Share Link তৈরি করুন।'
              : 'Use Share & Files to generate external password-protected links with optional expiry.'}
          </li>
          <li>
            {lang === 'bn'
              ? 'অ্যাপটি GitHub ও Vercel-এ পাবলিশ করা থাকলে Supabase Dashboard-এ নিরাপত্তা নিয়ম (RLS) ও Authentication URL নিয়মিত পর্যালোচনা করুন।'
              : 'When deployed via GitHub and Vercel, periodically review RLS policies and Authentication URLs in Supabase Dashboard.'}
          </li>
        </ol>
      </section>
    </div>
  );
}
