import React from 'react';
import {
  Clock,
  LogIn,
  LogOut,
  MapPin,
  ArrowRight,
  Pin,
  Sparkles,
} from 'lucide-react';
import { createAttendanceRecord, updateAttendanceCheckout } from '../lib/store';
import {
  evaluateCheckInStatus,
  evaluateCheckOutStatus,
  formatDhakaTimeOnly,
  formatDurationMinutes,
  formatShortDate,
  getDhakaDateStr,
  getDhakaTimeStr,
  isOverdue,
} from '../lib/dhaka';
import { t } from '../lib/i18n';
import { Avatar, btnPrimaryCls, btnSecondaryCls, inputCls } from './ui';
import type {
  AppNotification,
  AttendanceRecord,
  CompanySettings,
  ContentItem,
  DirectoryMember,
  LangCode,
  Notice,
  TaskItem,
  UserProfile,
  ViewId,
} from '../types';

export function DashboardView({
  lang,
  companyId,
  profile,
  settings,
  directory,
  tasks,
  attendance,
  contentItems,
  notices,
  notifications,
  onNavigate,
  onRefresh,
  onSeedStarter,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  settings: CompanySettings;
  directory: DirectoryMember[];
  tasks: TaskItem[];
  attendance: AttendanceRecord[];
  contentItems: ContentItem[];
  notices: Notice[];
  notifications: AppNotification[];
  onNavigate: (v: ViewId) => void;
  onRefresh: () => Promise<void>;
  onSeedStarter: () => Promise<void>;
}) {
  const [clockText, setClockText] = React.useState(() => getDhakaTimeStr());
  const [locText, setLocText] = React.useState('');
  const [attBusy, setAttBusy] = React.useState(false);
  const [seedBusy, setSeedBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState('');

  React.useEffect(() => {
    const id = window.setInterval(() => setClockText(getDhakaTimeStr()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const today = getDhakaDateStr();
  const todayMyRecord = attendance.find((a) => a.workDate === today && a.userId === profile.uid);

  const todayTaskCount = tasks.filter((tk) => tk.deadline === today && tk.status !== 'done').length;
  const pendingCount = tasks.filter((tk) => tk.status !== 'done').length;
  const overdueCount = tasks.filter((tk) => isOverdue(tk.deadline, tk.status === 'done')).length;
  const doneCount = tasks.filter((tk) => tk.status === 'done').length;

  const activeMembers = directory.filter((m) => m.isActive);
  const todayAttendance = attendance.filter((a) => a.workDate === today);
  const presentIds = new Set(
    todayAttendance.filter((a) => a.status === 'present' || a.status === 'half_day').map((a) => a.userId),
  );
  const lateIds = new Set(todayAttendance.filter((a) => a.status === 'late').map((a) => a.userId));
  const leaveIds = new Set(todayAttendance.filter((a) => a.status === 'leave').map((a) => a.userId));

  const absentMembers = activeMembers.filter(
    (m) => !presentIds.has(m.uid) && !lateIds.has(m.uid) && !leaveIds.has(m.uid),
  );

  const upcomingContent = [...contentItems]
    .filter((c) => c.publishDate >= today && c.status !== 'published')
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate))
    .slice(0, 4);

  const recentNotices = notices.slice(0, 3);
  const recentNotifs = notifications.slice(0, 4);
  const showStarterPrompt =
    profile.role === 'admin' && tasks.length === 0 && contentItems.length === 0 && notices.length === 0;

  const captureGps = () => {
    if (!navigator.geolocation) {
      setFeedback(lang === 'bn' ? 'ব্রাউজার GPS সমর্থন করে না।' : 'Geolocation not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocText(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setFeedback('');
      },
      () => {
        setFeedback(lang === 'bn' ? 'লোকেশন পাওয়া যায়নি।' : 'Unable to fetch location.');
      },
      { timeout: 8000 },
    );
  };

  const handleCheckIn = async () => {
    setAttBusy(true);
    setFeedback('');
    const now = new Date();
    const recordId = `${today}_${profile.uid}`;
    const status = evaluateCheckInStatus(now, settings);
    try {
      await createAttendanceRecord(companyId, {
        id: recordId,
        userId: profile.uid,
        userName: profile.fullName,
        departmentId: profile.departmentId ?? '',
        workDate: today,
        checkInAt: now.toISOString(),
        checkOutAt: '',
        checkInLocation: locText.trim().slice(0, 200),
        checkOutLocation: '',
        status,
        workMinutes: 0,
        note: '',
      });
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setAttBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayMyRecord || !todayMyRecord.checkInAt) return;
    setAttBusy(true);
    setFeedback('');
    const now = new Date();
    const checkInMs = new Date(todayMyRecord.checkInAt).getTime();
    const workMinutes = Math.max(1, Math.round((now.getTime() - checkInMs) / 60000));
    const status = evaluateCheckOutStatus(workMinutes, todayMyRecord.status, settings);
    try {
      await updateAttendanceCheckout(companyId, todayMyRecord.id, {
        checkOutAt: now.toISOString(),
        checkOutLocation: locText.trim().slice(0, 200),
        workMinutes,
        status,
        note: todayMyRecord.note ?? '',
      });
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setAttBusy(false);
    }
  };

  const handleSeed = async () => {
    setSeedBusy(true);
    setFeedback('');
    try {
      await onSeedStarter();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setSeedBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Attendance Row */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatShortDate(today, lang)} · Asia/Dhaka <span className="font-mono tabular-nums">{clockText}</span>
          </p>
          <h2 className="text-xl lg:text-2xl font-bold font-display text-slate-900 dark:text-white">
            {lang === 'bn' ? `স্বাগতম, ${profile.fullName}` : `Good day, ${profile.fullName}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {settings.companyName} · {lang === 'bn' ? 'অফিস সময়' : 'Hours'}:{' '}
            <span className="font-mono tabular-nums">
              {settings.workStartTime} – {settings.workEndTime}
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {!todayMyRecord?.checkOutAt && (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={locText}
                onChange={(e) => setLocText(e.target.value)}
                placeholder={t(lang, 'locationOptional')}
                className={`${inputCls} sm:w-44`}
              />
              <button
                type="button"
                onClick={captureGps}
                title={t(lang, 'captureLocation')}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
              </button>
            </div>
          )}

          {!todayMyRecord ? (
            <button type="button" onClick={handleCheckIn} disabled={attBusy} className={btnPrimaryCls}>
              <LogIn className="w-4 h-4" />
              {t(lang, 'quickCheckIn')}
            </button>
          ) : !todayMyRecord.checkOutAt ? (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'checkedInAt')}</p>
                <p className="text-sm font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                  {formatDhakaTimeOnly(todayMyRecord.checkInAt, lang)}
                </p>
              </div>
              <button type="button" onClick={handleCheckOut} disabled={attBusy} className={btnPrimaryCls}>
                <LogOut className="w-4 h-4" />
                {t(lang, 'quickCheckOut')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {t(lang, 'shiftCompleted')} ·{' '}
                <strong className="font-mono tabular-nums">
                  {formatDurationMinutes(todayMyRecord.workMinutes)}
                </strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <p className="text-xs text-amber-700 dark:text-amber-400 px-1">{feedback}</p>
      )}

      {showStarterPrompt && (
        <div className="bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'নতুন ওয়ার্কস্পেস প্রস্তুত' : 'Your workspace is ready'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'দ্রুত শুরু করতে ৩টি ডিপার্টমেন্ট, নমুনা টাস্ক, কনটেন্ট ও একটি স্বাগতম নোটিশ যোগ করতে পারেন।'
                  : 'Add 3 departments, sample tasks, content items, and a welcome notice in one click.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleSeed} disabled={seedBusy} className={btnPrimaryCls}>
            {seedBusy ? t(lang, 'seedingDemo') : t(lang, 'seedDemoBtn')}
          </button>
        </div>
      )}

      {/* 4-column Task KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t(lang, 'todayTasks'), value: todayTaskCount, accent: 'text-orange-600 dark:text-orange-400' },
          { label: t(lang, 'pendingTasks'), value: pendingCount, accent: 'text-slate-900 dark:text-white' },
          { label: t(lang, 'overdueTasks'), value: overdueCount, accent: 'text-red-600 dark:text-red-400' },
          { label: t(lang, 'doneTasks'), value: doneCount, accent: 'text-emerald-600 dark:text-emerald-400' },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate('tasks')}
            className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700 rounded-xl p-5 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className={`text-3xl font-bold font-mono tabular-nums mt-2 ${kpi.accent}`}>
              {kpi.value}
            </p>
          </button>
        ))}
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Attendance Roster */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'আজকের টিম উপস্থিতি' : "Today's Team Attendance"}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              {lang === 'bn' ? 'বিস্তারিত' : 'View all'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'presentToday')}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {presentIds.size}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'lateToday')}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {lateIds.size}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'absentToday')}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                {absentMembers.length}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
            {activeMembers.slice(0, 8).map((member) => {
              const rec = todayAttendance.find((a) => a.userId === member.uid);
              const label = rec
                ? rec.status === 'late'
                  ? t(lang, 'attLate')
                  : rec.status === 'half_day'
                    ? t(lang, 'attHalfDay')
                    : rec.status === 'leave'
                      ? t(lang, 'attLeave')
                      : rec.status === 'absent'
                        ? t(lang, 'attAbsent')
                        : t(lang, 'attPresent')
                : t(lang, 'attAbsent');
              const cls = rec
                ? rec.status === 'late' || rec.status === 'half_day'
                  ? 'text-amber-700 dark:text-amber-400'
                  : rec.status === 'absent'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400';
              return (
                <div key={member.uid} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={member.avatarUrl} name={member.fullName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {member.fullName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {member.designation || t(lang, member.role === 'admin' ? 'roleAdmin' : member.role === 'manager' ? 'roleManager' : 'roleEmployee')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-xs font-medium ${cls}`}>{label}</p>
                    {rec?.checkInAt && (
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDhakaTimeOnly(rec.checkInAt, lang)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
            {activeMembers.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center">{t(lang, 'noData')}</p>
            )}
          </div>
        </section>

        {/* Upcoming Content Schedule */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t(lang, 'upcomingContent')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('content')}
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              {lang === 'bn' ? 'ক্যালেন্ডার' : 'Calendar'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingContent.map((item) => (
              <div key={item.id} className="py-3 space-y-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                  {item.platform} · <span className="font-mono tabular-nums">{item.publishDate}</span>
                  {item.publishTime ? ` ${item.publishTime}` : ''} · {item.status}
                </p>
              </div>
            ))}
            {upcomingContent.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center">{t(lang, 'noData')}</p>
            )}
          </div>
        </section>
      </div>

      {/* Notices & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t(lang, 'recentNotices')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              {lang === 'bn' ? 'সব নোটিশ' : 'All notices'}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentNotices.map((ntc) => (
              <div key={ntc.id} className="py-3 space-y-1">
                <div className="flex items-center gap-2">
                  {ntc.isPinned && <Pin className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />}
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                    {ntc.title}
                  </p>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {ntc.body}
                </p>
              </div>
            ))}
            {recentNotices.length === 0 && (
              <p className="text-xs text-slate-500 py-5 text-center">{t(lang, 'noData')}</p>
            )}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t(lang, 'recentNotifications')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className={btnSecondaryCls + ' !py-1 !px-2.5 !text-xs'}
            >
              {lang === 'bn' ? 'টাস্ক খুলুন' : 'Open Tasks'}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentNotifs.map((n) => (
              <div
                key={n.id}
                className="py-3 flex items-start justify-between gap-3 cursor-pointer"
                onClick={() => {
                  if (n.linkView) onNavigate(n.linkView as ViewId);
                }}
              >
                <div className="min-w-0">
                  <p className={`text-sm truncate ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'font-semibold text-slate-900 dark:text-white'}`}>
                    {n.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                    {n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <span className="text-[11px] font-medium text-orange-600 dark:text-orange-400 shrink-0">
                    {lang === 'bn' ? 'নতুন' : 'New'}
                  </span>
                )}
              </div>
            ))}
            {recentNotifs.length === 0 && (
              <p className="text-xs text-slate-500 py-5 text-center">{t(lang, 'noNotifications')}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
