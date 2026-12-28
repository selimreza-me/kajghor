import React from 'react';
import {
  Download,
  Check,
  Globe,
  Moon,
  Sun,
  Copy,
  Settings,
  BookOpen,
  Sparkles,
  Building2,
  UserPlus,
  KeyRound,
  Kanban,
  Clock,
  FolderOpen,
  ShieldCheck,
} from 'lucide-react';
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

  const [activeTab, setActiveTab] = React.useState<'general' | 'guide'>('general');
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

  const adminGuideSteps = lang === 'bn'
    ? [
        {
          icon: Sparkles,
          title: 'প্রথম শুরু ও নমুনা তথ্য যোগ করুন',
          body: 'প্রথমবার ড্যাশবোর্ডে গিয়ে "নমুনা তথ্য যোগ করুন" বাটনে ক্লিক করলে ডিপার্টমেন্ট, টাস্ক ও নোটিশ স্বয়ংক্রিয়ভাবে তৈরি হবে। এরপর "সাধারণ সেটিংস" থেকে কোম্পানির নাম, অফিসের সময় ও সাপ্তাহিক ছুটির দিন আপনার মতো করে সাজিয়ে নিন।',
        },
        {
          icon: Building2,
          title: 'ডিপার্টমেন্ট তৈরি ও পরিচালনা',
          body: '"কর্মী ও টিম" পেজ থেকে আপনার কোম্পানির প্রয়োজন অনুযায়ী ডিপার্টমেন্ট যোগ করুন। যেকোনো সময় ডিপার্টমেন্টের নাম পরিবর্তন বা মুছে ফেলা যাবে।',
        },
        {
          icon: UserPlus,
          title: 'নতুন কর্মী যোগ ও লগইন তথ্য দেওয়া',
          body: '"কর্মী ও টিম" পেজের "নতুন কর্মী যোগ করুন" বাটনে ক্লিক করে কর্মীর নাম, ইমেইল বা ফোন নম্বর, পাসওয়ার্ড, পদবি, ডিপার্টমেন্ট ও রোল (Employee / Manager / Admin) সেট করুন। অ্যাকাউন্ট তৈরি হলে সাথে সাথেই একটি কপি কার্ড আসবে—সেখান থেকে ইমেইল/ফোন, পাসওয়ার্ড ও কর্মীদের আলাদা লগইন লিংক কপি করে কর্মীকে পাঠিয়ে দিন।',
        },
        {
          icon: KeyRound,
          title: 'কর্মীর পাসওয়ার্ড পরিবর্তন ও রিমুভ',
          body: 'কোনো কর্মী পাসওয়ার্ড ভুলে গেলে "কর্মী ও টিম" পেজে তার নামের পাশে Edit বাটনে ক্লিক করে নতুন পাসওয়ার্ড সেট করে দিতে পারবেন। কোনো কর্মী চাকরি ছেড়ে দিলে Edit বা সরাসরি Remove বাটন থেকে রিমুভ করলে সাথে সাথে তার প্রবেশ বন্ধ হয়ে যাবে।',
        },
        {
          icon: Kanban,
          title: 'কাজ, কনটেন্ট ক্যালেন্ডার ও নোটিশ',
          body: '"টাস্ক বোর্ড" থেকে কর্মীদের কাজ ভাগ করে দিন এবং সময়সীমা ও মন্তব্যের মাধ্যমে অগ্রগতি দেখুন। "কনটেন্ট ক্যালেন্ডার"-এ সোশ্যাল মিডিয়া পোস্টের পরিকল্পনা রাখুন এবং "নোটিশ বোর্ড" থেকে পুরো কোম্পানি বা নির্দিষ্ট ডিপার্টমেন্টে জরুরি ঘোষণা দিন।',
        },
        {
          icon: Clock,
          title: 'হাজিরা, ছুটি ও রিপোর্ট দেখা',
          body: 'কর্মীরা প্রতিদিন অফিসের সময় অনুযায়ী (Asia/Dhaka) চেক-ইন ও চেক-আউট করবে। "হাজিরা ও ছুটি" পেজ থেকে অ্যাডমিন বা ম্যানেজার ছুটির আবেদন অনুমোদন বা বাতিল করতে পারবেন এবং "রিপোর্ট" পেজে কাজের ও উপস্থিতির সারসংক্ষেপ দেখা যাবে।',
        },
        {
          icon: FolderOpen,
          title: 'ফাইল সংরক্ষণ ও নিরাপদ শেয়ার লিংক',
          body: '"শেয়ার ও ফাইল" পেজে ফোল্ডার তৈরি করে দরকারি ফাইল বা লিংক দলের সবার জন্য অথবা নির্দিষ্ট ডিপার্টমেন্টের জন্য রাখুন। বাইরের কোনো ক্লায়েন্টকে ফাইল বা লিংক পাঠাতে পাসওয়ার্ড ও মেয়াদ দিয়ে Share Link তৈরি করুন।',
        },
        {
          icon: ShieldCheck,
          title: 'ব্যাকআপ ও সহজ নিরাপত্তা টিপস',
          body: 'নিয়মিত "সাধারণ সেটিংস" থেকে "ব্যাকআপ ডাউনলোড" বাটনে ক্লিক করে গুরুত্বপূর্ণ তথ্যের কপি সংরক্ষণ করুন। আপনার অ্যাডমিন পাসওয়ার্ড কারো সাথে শেয়ার করবেন না এবং কর্মীদের লগইন লিংক শুধু আপনার টিমের সদস্যদেরই দিন—কারণ কর্মীরা নিজেরা অ্যাকাউন্ট খুলতে পারবে না, শুধু অ্যাডমিন যুক্ত করলেই লগইন করতে পারবে।',
        },
      ]
    : [
        {
          icon: Sparkles,
          title: 'Get Started with Starter Data',
          body: 'On your first visit to the Dashboard, click "Add Starter Workspace Data" to automatically set up sample departments, tasks, and notices. Then open "General Settings" to update your company name, office hours, and weekly off days.',
        },
        {
          icon: Building2,
          title: 'Create & Manage Departments',
          body: 'Go to "Employees" to add departments for your company. You can rename or remove any department whenever your team structure changes.',
        },
        {
          icon: UserPlus,
          title: 'Create Employee Accounts & Share Login',
          body: 'In "Employees", click "Add Employee" to set the employee’s name, email or phone, password, designation, department, and role (Employee / Manager / Admin). A copy card appears immediately—copy the email/phone, password, and the dedicated Employee Login Link and share them with your teammate.',
        },
        {
          icon: KeyRound,
          title: 'Reset Passwords & Remove Employees',
          body: 'If an employee forgets their password, open Edit next to their name and set a new password anytime. When someone leaves your company, remove them from Edit or the Remove button to revoke workspace access immediately.',
        },
        {
          icon: Kanban,
          title: 'Tasks, Content Calendar & Notices',
          body: 'Assign tasks with deadlines and track progress via comments inside "Tasks". Plan posts in "Content Calendar" and publish or pin announcements for the whole company or a specific department in "Notices".',
        },
        {
          icon: Clock,
          title: 'Attendance, Leave & Reports',
          body: 'Employees check in and out based on your Asia/Dhaka office hours. Admins and Managers can approve or decline leave requests inside "Attendance & Leave" and review summaries in "Reports".',
        },
        {
          icon: FolderOpen,
          title: 'Files & Password-Protected Share Links',
          body: 'Organize internal files and links in folders inside "Share & Files", visible to everyone or selected departments/members. For external clients, generate a Share Link with an optional password and expiry date.',
        },
        {
          icon: ShieldCheck,
          title: 'Backups & Simple Security Tips',
          body: 'Download a JSON backup regularly from "General Settings" to keep a copy of your workspace records. Keep your admin password private and share the employee login link only with your team—employees cannot self-register without an admin adding them first.',
        },
      ];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Settings Section Tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('general')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'general'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          {lang === 'bn' ? 'সাধারণ সেটিংস' : 'General Settings'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guide')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'guide'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          {lang === 'bn' ? 'ব্যবহার নির্দেশিকা' : 'User Guide'}
        </button>
      </div>

      {activeTab === 'general' && (
        <>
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
        </>
      )}

      {activeTab === 'guide' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 space-y-5">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4 space-y-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-orange-600" />
              {lang === 'bn' ? 'কোম্পানি অ্যাডমিনের ব্যবহার নির্দেশিকা' : 'Company Admin User Guide'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'কাজঘর সহজে পরিচালনার জন্য নিচের ধাপগুলো অনুসরণ করুন।'
                : 'Follow these steps to set up and manage your team workspace smoothly.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {lang === 'bn'
                  ? 'কর্মীদের আলাদা লগইন লিংক (ইমেইল ও পাসওয়ার্ডের সাথে শেয়ার করুন):'
                  : 'Employee Login Link (share along with email & password):'}
              </p>
              <p className="text-xs font-mono text-orange-700 dark:text-orange-400 break-all">
                {companyLoginUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyLoginUrl()}
              className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs shrink-0'}
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? t(lang, 'copied') : t(lang, 'copyLoginLink')}
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {adminGuideSteps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="py-4 first:pt-1 last:pb-1 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {idx + 1}. {step.title}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
