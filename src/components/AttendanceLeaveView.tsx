import React from 'react';
import { Download, Printer, LogIn, LogOut, MapPin, Plus, Check, X, Trash2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { safeId } from '../lib/supabase';
import {
  countDaysInclusive,
  evaluateCheckInStatus,
  evaluateCheckOutStatus,
  formatDhakaTimeOnly,
  formatDurationMinutes,
  formatMonthLabel,
  getDhakaDateStr,
} from '../lib/dhaka';
import {
  createAttendanceRecord,
  createHoliday,
  createLeaveRequest,
  createNotification,
  deleteHoliday,
  deleteLeaveRequest,
  updateAttendanceCheckout,
  updateLeaveStatus,
} from '../lib/store';
import { t } from '../lib/i18n';
import { Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  AttendanceRecord,
  CompanySettings,
  DirectoryMember,
  Holiday,
  LangCode,
  LeaveRequest,
  LeaveType,
  UserProfile,
} from '../types';

export function AttendanceLeaveView({
  lang,
  companyId,
  profile,
  settings,
  directory,
  attendance,
  leaves,
  holidays,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  settings: CompanySettings;
  directory: DirectoryMember[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  holidays: Holiday[];
  onRefresh: () => Promise<void>;
}) {
  const [tab, setTab] = React.useState<'today' | 'leave' | 'report' | 'holidays'>('today');
  const [month, setMonth] = React.useState(getDhakaDateStr().slice(0, 7));
  const [locText, setLocText] = React.useState('');
  const [attBusy, setAttBusy] = React.useState(false);

  // Leave modal
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const [leaveType, setLeaveType] = React.useState<LeaveType>('casual');
  const [startDate, setStartDate] = React.useState(getDhakaDateStr());
  const [endDate, setEndDate] = React.useState(getDhakaDateStr());
  const [reason, setReason] = React.useState('');
  const [savingLeave, setSavingLeave] = React.useState(false);

  // Holiday form
  const [holTitle, setHolTitle] = React.useState('');
  const [holDate, setHolDate] = React.useState(getDhakaDateStr());
  const [holType, setHolType] = React.useState<'public' | 'company'>('public');
  const [actionError, setActionError] = React.useState('');

  const today = getDhakaDateStr();
  const isMgrOrAdmin = profile.role === 'admin' || profile.role === 'manager';
  const myToday = attendance.find((a) => a.workDate === today && a.userId === profile.uid);

  const captureGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocText(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`),
      () => {},
      { timeout: 8000 },
    );
  };

  const handleCheckIn = async () => {
    setAttBusy(true);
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
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setAttBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!myToday?.checkInAt) return;
    setAttBusy(true);
    setActionError('');
    const now = new Date();
    const mins = Math.max(1, Math.round((now.getTime() - new Date(myToday.checkInAt).getTime()) / 60000));
    const status = evaluateCheckOutStatus(mins, myToday.status, settings);
    try {
      await updateAttendanceCheckout(companyId, myToday.id, {
        checkOutAt: now.toISOString(),
        checkOutLocation: locText.trim().slice(0, 200),
        workMinutes: mins,
        status,
        note: myToday.note ?? '',
      });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setAttBusy(false);
    }
  };

  const submitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setSavingLeave(true);
    const totalDays = countDaysInclusive(startDate, endDate);
    try {
      const id = safeId('lv');
      await createLeaveRequest(companyId, {
        id,
        userId: profile.uid,
        userName: profile.fullName,
        departmentId: profile.departmentId ?? '',
        leaveType,
        startDate,
        endDate: endDate < startDate ? startDate : endDate,
        totalDays,
        reason: reason.trim().slice(0, 1000),
        status: 'pending',
      });
      for (const m of directory.filter((d) => d.role === 'admin' && d.uid !== profile.uid)) {
        await createNotification(companyId, {
          userId: m.uid,
          type: 'leave',
          title: lang === 'bn' ? 'নতুন ছুটির আবেদন' : 'New Leave Request',
          message: `${profile.fullName} · ${startDate} -> ${endDate}`,
          linkView: 'attendance',
          emailQueued: true,
        });
      }
      setLeaveOpen(false);
      setReason('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingLeave(false);
    }
  };

  const reviewLeave = async (lv: LeaveRequest, nextStatus: 'approved' | 'rejected') => {
    setActionError('');
    try {
      await updateLeaveStatus(companyId, lv.id, {
        status: nextStatus,
        reviewedBy: profile.uid,
        reviewedByName: profile.fullName,
        reviewNote: '',
        reviewedAt: new Date().toISOString(),
      });
      await createNotification(companyId, {
        userId: lv.userId,
        type: 'leave',
        title:
          nextStatus === 'approved'
            ? lang === 'bn' ? 'আপনার ছুটি অনুমোদিত হয়েছে' : 'Leave Request Approved'
            : lang === 'bn' ? 'আপনার ছুটির আবেদন বাতিল হয়েছে' : 'Leave Request Rejected',
        message: `${lv.startDate} -> ${lv.endDate} (${lv.totalDays} days)`,
        linkView: 'attendance',
        emailQueued: true,
      });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const removeLeave = async (lv: LeaveRequest) => {
    setActionError('');
    try {
      await deleteLeaveRequest(companyId, lv.id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holTitle.trim()) return;
    setActionError('');
    try {
      await createHoliday(companyId, {
        title: holTitle.trim().slice(0, 120),
        date: holDate,
        type: holType,
        createdBy: profile.uid,
      });
      setHolTitle('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const removeHoliday = async (id: string) => {
    setActionError('');
    try {
      await deleteHoliday(companyId, id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const statusText = (s: string) =>
    s === 'present'
      ? t(lang, 'attPresent')
      : s === 'late'
        ? t(lang, 'attLate')
        : s === 'half_day'
          ? t(lang, 'attHalfDay')
          : s === 'leave'
            ? t(lang, 'attLeave')
            : s === 'holiday'
              ? t(lang, 'attHoliday')
              : t(lang, 'attAbsent');

  const leaveTypeText = (lt: LeaveType) =>
    lt === 'casual'
      ? t(lang, 'leaveCasual')
      : lt === 'sick'
        ? t(lang, 'leaveSick')
        : lt === 'annual'
          ? t(lang, 'leaveAnnual')
          : t(lang, 'leaveUnpaid');

  // Leave balance for current user
  const usedLeaveDays = (lt: LeaveType) =>
    leaves
      .filter((l) => l.userId === profile.uid && l.leaveType === lt && l.status === 'approved')
      .reduce((acc, l) => acc + l.totalDays, 0);

  const monthRecords = attendance
    .filter((a) => a.workDate.startsWith(month))
    .sort((a, b) => b.workDate.localeCompare(a.workDate));

  const exportAttendanceExcel = () => {
    const rows = monthRecords.map((r) => ({
      Date: r.workDate,
      Employee: r.userName,
      CheckIn: r.checkInAt ? formatDhakaTimeOnly(r.checkInAt, 'en') : '',
      CheckOut: r.checkOutAt ? formatDhakaTimeOnly(r.checkOutAt, 'en') : '',
      Status: r.status,
      Duration: formatDurationMinutes(r.workMinutes),
      Location: r.checkInLocation || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, `kajghor-attendance-${month}.xlsx`);
  };

  const weekdayNames = lang === 'bn'
    ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-5">
      {actionError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="p-0.5 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg overflow-x-auto">
          {([
            { id: 'today', label: lang === 'bn' ? 'দৈনিক উপস্থিতি' : 'Daily Attendance' },
            { id: 'leave', label: lang === 'bn' ? 'ছুটির আবেদন' : 'Leave Requests' },
            { id: 'report', label: lang === 'bn' ? 'মাসিক রিপোর্ট' : 'Monthly Report' },
            { id: 'holidays', label: lang === 'bn' ? 'ছুটির তালিকা' : 'Holidays' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'leave' && (
          <button type="button" onClick={() => setLeaveOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            {lang === 'bn' ? 'ছুটির আবেদন করুন' : 'Apply for Leave'}
          </button>
        )}

        {tab === 'report' && (
          <div className="flex items-center gap-2 no-print">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${inputCls} !w-40`} />
            <button type="button" onClick={exportAttendanceExcel} className={btnSecondaryCls}>
              <Download className="w-4 h-4" />
              {t(lang, 'exportExcel')}
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
              <Printer className="w-4 h-4" />
              {t(lang, 'exportPdf')}
            </button>
          </div>
        )}
      </div>

      {/* Tab 1: Today */}
      {tab === 'today' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Asia/Dhaka · {today}</p>
              <p className="text-base font-semibold mt-0.5">
                {myToday
                  ? `${statusText(myToday.status)} · ${formatDhakaTimeOnly(myToday.checkInAt, lang)}${myToday.checkOutAt ? ` → ${formatDhakaTimeOnly(myToday.checkOutAt, lang)}` : ''}`
                  : lang === 'bn' ? 'আজ এখনো চেক-ইন করেননি' : 'Not checked in yet today'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!myToday?.checkOutAt && (
                <>
                  <input
                    type="text"
                    value={locText}
                    onChange={(e) => setLocText(e.target.value)}
                    placeholder={t(lang, 'locationOptional')}
                    className={`${inputCls} w-44`}
                  />
                  <button type="button" onClick={captureGps} className={btnSecondaryCls} title={t(lang, 'captureLocation')}>
                    <MapPin className="w-4 h-4" />
                  </button>
                </>
              )}
              {!myToday ? (
                <button type="button" onClick={handleCheckIn} disabled={attBusy} className={btnPrimaryCls}>
                  <LogIn className="w-4 h-4" />
                  {t(lang, 'quickCheckIn')}
                </button>
              ) : !myToday.checkOutAt ? (
                <button type="button" onClick={handleCheckOut} disabled={attBusy} className={btnPrimaryCls}>
                  <LogOut className="w-4 h-4" />
                  {t(lang, 'quickCheckOut')}
                </button>
              ) : (
                <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatDurationMinutes(myToday.workMinutes)}
                </span>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'কর্মী' : 'Employee'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'চেক-ইন' : 'Check In'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'চেক-আউট' : 'Check Out'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'মোট সময়' : 'Duration'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...attendance]
                  .sort((a, b) => b.workDate.localeCompare(a.workDate))
                  .slice(0, 40)
                  .map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs">{r.workDate}</td>
                      <td className="py-2.5 px-4 font-medium">{r.userName}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs">
                        {formatDhakaTimeOnly(r.checkInAt, lang)}
                        {(isMgrOrAdmin || r.userId === profile.uid) && r.checkInLocation
                          ? ` · ${r.checkInLocation}`
                          : ''}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs">
                        {formatDhakaTimeOnly(r.checkOutAt, lang)}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs">
                        {formatDurationMinutes(r.workMinutes)}
                      </td>
                      <td className={`py-2.5 px-4 text-xs font-medium ${r.status === 'late' || r.status === 'half_day' ? 'text-amber-600 dark:text-amber-400' : r.status === 'absent' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {statusText(r.status)}
                      </td>
                    </tr>
                  ))}
                {attendance.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                      {t(lang, 'noData')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Leave */}
      {tab === 'leave' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { type: 'casual' as LeaveType, quota: profile.casualLeaveQuota ?? 10, label: t(lang, 'leaveCasual') },
              { type: 'sick' as LeaveType, quota: profile.sickLeaveQuota ?? 10, label: t(lang, 'leaveSick') },
              { type: 'annual' as LeaveType, quota: profile.annualLeaveQuota ?? 14, label: t(lang, 'leaveAnnual') },
            ].map((b) => {
              const used = usedLeaveDays(b.type);
              return (
                <div key={b.type} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <p className="text-xs text-slate-500">{b.label}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
                    {Math.max(0, b.quota - used)} <span className="text-sm font-normal text-slate-400">/ {b.quota}</span>
                  </p>
                </div>
              );
            })}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">{lang === 'bn' ? 'কর্মী' : 'Employee'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'তারিখ' : 'Dates'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'দিন' : 'Days'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'কারণ' : 'Reason'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaves.map((lv) => {
                  const canDelete = profile.role === 'admin' || (lv.userId === profile.uid && lv.status === 'pending');
                  return (
                    <tr key={lv.id}>
                      <td className="py-3 px-4 font-medium">{lv.userName}</td>
                      <td className="py-3 px-4 text-xs">{leaveTypeText(lv.leaveType)}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        {lv.startDate} → {lv.endDate}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs">{lv.totalDays}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">{lv.reason}</td>
                      <td className={`py-3 px-4 text-xs font-medium ${lv.status === 'approved' ? 'text-emerald-600' : lv.status === 'rejected' ? 'text-red-600' : 'text-amber-600'}`}>
                        {lv.status === 'approved' ? t(lang, 'leaveApproved') : lv.status === 'rejected' ? t(lang, 'leaveRejected') : t(lang, 'leavePending')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isMgrOrAdmin && lv.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => reviewLeave(lv, 'approved')}
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 cursor-pointer"
                                title={t(lang, 'leaveApproved')}
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => reviewLeave(lv, 'rejected')}
                                className="p-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-400 cursor-pointer"
                                title={t(lang, 'leaveRejected')}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void removeLeave(lv)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              title={t(lang, 'delete')}
                              aria-label={t(lang, 'delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {leaves.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                      {t(lang, 'noData')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Monthly Report */}
      {tab === 'report' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold">{formatMonthLabel(month, lang)}</h3>
            <p className="text-xs text-slate-500">
              {settings.companyName} · {lang === 'bn' ? 'মোট রেকর্ড' : 'Total records'}:{' '}
              <span className="font-mono tabular-nums">{monthRecords.length}</span>
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'কর্মী' : 'Employee'}</th>
                  <th className="py-2.5 px-3 text-right">{t(lang, 'attPresent')}</th>
                  <th className="py-2.5 px-3 text-right">{t(lang, 'attLate')}</th>
                  <th className="py-2.5 px-3 text-right">{t(lang, 'attHalfDay')}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'মোট ঘন্টা' : 'Hours'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {directory.map((m) => {
                  const recs = monthRecords.filter((r) => r.userId === m.uid);
                  const present = recs.filter((r) => r.status === 'present').length;
                  const late = recs.filter((r) => r.status === 'late').length;
                  const half = recs.filter((r) => r.status === 'half_day').length;
                  const mins = recs.reduce((a, r) => a + (r.workMinutes || 0), 0);
                  return (
                    <tr key={m.uid}>
                      <td className="py-2.5 px-3 font-medium">{m.fullName}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{present}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-600">{late}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{half}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatDurationMinutes(mins)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Weekends & Public Holidays */}
      {tab === 'holidays' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold">{lang === 'bn' ? 'সাপ্তাহিক ছুটি' : 'Weekly Off Days'}</h3>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {(settings.weeklyOffDays ?? [5, 6]).map((d) => weekdayNames[d]).join(', ')}
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'সাপ্তাহিক ছুটি পরিবর্তন করতে সেটিংস পেজ ব্যবহার করুন।'
                : 'Change weekly off days from the Settings page.'}
            </p>

            {profile.role === 'admin' && (
              <form onSubmit={addHoliday} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {lang === 'bn' ? 'নতুন সরকারি/অফিস ছুটি যোগ' : 'Add Holiday'}
                </h4>
                <input
                  type="text"
                  value={holTitle}
                  onChange={(e) => setHolTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'ছুটির নাম' : 'Holiday title'}
                  className={inputCls}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" value={holDate} onChange={(e) => setHolDate(e.target.value)} className={inputCls} required />
                  <select value={holType} onChange={(e) => setHolType(e.target.value as 'public' | 'company')} className={inputCls}>
                    <option value="public">{lang === 'bn' ? 'সরকারি ছুটি' : 'Public'}</option>
                    <option value="company">{lang === 'bn' ? 'কোম্পানির ছুটি' : 'Company'}</option>
                  </select>
                </div>
                <button type="submit" className={btnPrimaryCls}>{t(lang, 'add')}</button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {h.date} · {h.type === 'public' ? (lang === 'bn' ? 'সরকারি' : 'Public') : lang === 'bn' ? 'অফিস' : 'Company'}
                  </p>
                </div>
                {profile.role === 'admin' && (
                  <button type="button" onClick={() => removeHoliday(h.id)} className="p-2 text-slate-400 hover:text-red-600 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            {holidays.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">{t(lang, 'noData')}</p>
            )}
          </div>
        </div>
      )}

      <Modal open={leaveOpen} title={lang === 'bn' ? 'ছুটির আবেদন' : 'Apply for Leave'} onClose={() => setLeaveOpen(false)}>
        <form onSubmit={submitLeave} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'ছুটির ধরন' : 'Leave Type'}</label>
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)} className={inputCls}>
              <option value="casual">{t(lang, 'leaveCasual')}</option>
              <option value="sick">{t(lang, 'leaveSick')}</option>
              <option value="annual">{t(lang, 'leaveAnnual')}</option>
              <option value="unpaid">{t(lang, 'leaveUnpaid')}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'শুরু' : 'Start Date'}</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'শেষ' : 'End Date'}</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} required />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'কারণ' : 'Reason'} *</label>
            <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} required maxLength={1000} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLeaveOpen(false)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={savingLeave} className={btnPrimaryCls}>{t(lang, 'save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
