import React from 'react';
import { Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { t } from '../lib/i18n';
import { Avatar, btnPrimaryCls, btnSecondaryCls } from './ui';
import type { AttendanceRecord, DirectoryMember, LangCode, TaskItem, UserProfile } from '../types';

export function ReportsView({
  lang,
  profile,
  directory,
  tasks,
  attendance,
}: {
  lang: LangCode;
  profile: UserProfile;
  directory: DirectoryMember[];
  tasks: TaskItem[];
  attendance: AttendanceRecord[];
}) {
  const members =
    profile.role === 'employee'
      ? directory.filter((m) => m.uid === profile.uid)
      : directory.filter((m) => m.isActive);

  const rows = members.map((m) => {
    const myTasks = tasks.filter((tk) => tk.assigneeIds.includes(m.uid));
    const completed = myTasks.filter((tk) => tk.status === 'done');
    const onTime = completed.filter((tk) => {
      if (!tk.deadline || !tk.completedAt) return true;
      return tk.completedAt.slice(0, 10) <= tk.deadline;
    }).length;
    const onTimeRate = completed.length > 0 ? Math.round((onTime / completed.length) * 100) : 0;

    const myAtt = attendance.filter((a) => a.userId === m.uid);
    const present = myAtt.filter((a) => a.status === 'present').length;
    const late = myAtt.filter((a) => a.status === 'late').length;

    return {
      uid: m.uid,
      name: m.fullName,
      shortName: m.fullName.split(/\s+/)[0],
      avatarUrl: m.avatarUrl,
      totalTasks: myTasks.length,
      completedTasks: completed.length,
      onTime,
      onTimeRate,
      present,
      late,
    };
  });

  const exportExcel = () => {
    const data = rows.map((r) => ({
      Employee: r.name,
      AssignedTasks: r.totalTasks,
      CompletedTasks: r.completedTasks,
      OnTimeCompleted: r.onTime,
      OnTimeRatePct: `${r.onTimeRate}%`,
      PresentDays: r.present,
      LateDays: r.late,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Performance');
    XLSX.writeFile(wb, 'kajghor-performance-report.xlsx');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-lg font-semibold">{lang === 'bn' ? 'কর্মী পারফরম্যান্স রিপোর্ট' : 'Employee Performance Report'}</h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'সময়মতো শেষ করা টাস্ক এবং উপস্থিতির সারাংশ' : 'On-time task completion and attendance summary'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={exportExcel} className={btnSecondaryCls}>
            <Download className="w-4 h-4" />
            {t(lang, 'exportExcel')}
          </button>
          <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
            <Printer className="w-4 h-4" />
            {t(lang, 'exportPdf')}
          </button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold mb-4">
            {lang === 'bn' ? 'সম্পন্ন টাস্ক বনাম উপস্থিতি' : 'Completed Tasks vs Present Days'}
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="completedTasks" name={lang === 'bn' ? 'সম্পন্ন টাস্ক' : 'Completed Tasks'} fill="#ea580c" radius={[4, 4, 0, 0]} />
                <Bar dataKey="present" name={lang === 'bn' ? 'উপস্থিত দিন' : 'Present Days'} fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
              <th className="py-3 px-4">{lang === 'bn' ? 'কর্মী' : 'Employee'}</th>
              <th className="py-3 px-4 text-right">{lang === 'bn' ? 'মোট টাস্ক' : 'Assigned'}</th>
              <th className="py-3 px-4 text-right">{lang === 'bn' ? 'সম্পন্ন' : 'Completed'}</th>
              <th className="py-3 px-4 text-right">{lang === 'bn' ? 'সময়মতো %' : 'On-Time %'}</th>
              <th className="py-3 px-4 text-right">{t(lang, 'attPresent')}</th>
              <th className="py-3 px-4 text-right">{t(lang, 'attLate')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.uid}>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={r.avatarUrl} name={r.name} size="xs" />
                    <span className="font-medium">{r.name}</span>
                  </div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{r.totalTasks}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">{r.completedTasks}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-orange-600 dark:text-orange-400 font-medium">
                  {r.onTimeRate}%
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{r.present}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{r.late}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
