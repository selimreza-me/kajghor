import React from 'react';
import { Plus, UserCheck, UserX, Edit3, Building2, Copy, Check } from 'lucide-react';
import { OperationType, handleDbError } from '../lib/supabase';
import { createDepartment, updateMemberAdmin, upsertInvite } from '../lib/store';
import { getDhakaDateStr } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { Avatar, Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  Department,
  DirectoryMember,
  EmployeeInvite,
  LangCode,
  UserProfile,
  UserRole,
} from '../types';

export function EmployeesView({
  lang,
  companyId,
  companySlug,
  profile,
  users,
  directory,
  invites,
  departments,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  companySlug: string;
  profile: UserProfile;
  users: UserProfile[];
  directory: DirectoryMember[];
  invites: EmployeeInvite[];
  departments: Department[];
  onRefresh: () => Promise<void>;
}) {
  const isAdmin = profile.role === 'admin';
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<DirectoryMember | null>(null);
  const [deptName, setDeptName] = React.useState('');
  const [deptNameBn, setDeptNameBn] = React.useState('');
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  // Invite form
  const [invEmail, setInvEmail] = React.useState('');
  const [invName, setInvName] = React.useState('');
  const [invPhone, setInvPhone] = React.useState('');
  const [invDesig, setInvDesig] = React.useState('');
  const [invDept, setInvDept] = React.useState('');
  const [invRole, setInvRole] = React.useState<UserRole>('employee');
  const [invJoin, setInvJoin] = React.useState(getDhakaDateStr());
  const [saving, setSaving] = React.useState(false);

  // Edit member form
  const [edRole, setEdRole] = React.useState<UserRole>('employee');
  const [edDesig, setEdDesig] = React.useState('');
  const [edDept, setEdDept] = React.useState('');
  const [edActive, setEdActive] = React.useState(true);

  const deptLabel = (id?: string) => {
    if (!id) return '—';
    const d = departments.find((x) => x.id === id);
    return d ? (lang === 'bn' ? d.nameBn : d.name) : '—';
  };

  const roleLabel = (r: UserRole) =>
    r === 'admin' ? t(lang, 'roleAdmin') : r === 'manager' ? t(lang, 'roleManager') : t(lang, 'roleEmployee');

  const submitInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invEmail.trim() || !invName.trim()) return;
    setSaving(true);
    try {
      await upsertInvite(companyId, {
        email: invEmail.trim().toLowerCase(),
        fullName: invName.trim().slice(0, 120),
        phone: invPhone.trim().slice(0, 40),
        designation: invDesig.trim().slice(0, 120),
        departmentId: invDept,
        role: invRole,
        joinDate: invJoin,
        createdBy: profile.uid,
      });
      setInviteOpen(false);
      setInvEmail('');
      setInvName('');
      setInvPhone('');
      setInvDesig('');
      await onRefresh();
    } catch (err) {
      handleDbError(err, OperationType.CREATE, `company_invites/${invEmail.trim().toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (m: DirectoryMember) => {
    setEditTarget(m);
    setEdRole(m.role);
    setEdDesig(m.designation ?? '');
    setEdDept(m.departmentId ?? '');
    setEdActive(m.isActive);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await updateMemberAdmin(companyId, editTarget.uid, {
        role: edRole,
        designation: edDesig,
        departmentId: edDept,
        isActive: edActive,
      });
      setEditTarget(null);
      await onRefresh();
    } catch (err) {
      handleDbError(err, OperationType.UPDATE, `company_members/${editTarget.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const addDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptNameBn.trim()) return;
    try {
      await createDepartment(companyId, {
        name: deptName,
        nameBn: deptNameBn,
        managerUid: profile.uid,
      });
      setDeptName('');
      setDeptNameBn('');
      await onRefresh();
    } catch (err) {
      handleDbError(err, OperationType.CREATE, 'company_departments');
    }
  };

  const companyLoginUrl = `${window.location.origin}/?company=${companySlug}`;
  const copyLoginUrl = async () => {
    await navigator.clipboard.writeText(companyLoginUrl);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{lang === 'bn' ? 'কর্মী ও টিম পরিচালনা' : 'Employees & Departments'}</h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'মোট সক্রিয় কর্মী:' : 'Active members:'}{' '}
            <span className="font-mono tabular-nums">{directory.filter((d) => d.isActive).length}</span>
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void copyLoginUrl()} className={btnSecondaryCls}>
              {copiedUrl ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copiedUrl ? t(lang, 'copied') : t(lang, 'copyLoginLink')}
            </button>
            <button type="button" onClick={() => setInviteOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'নতুন কর্মী যোগ করুন' : 'Add Employee'}
            </button>
          </div>
        )}
      </div>

      <div className="bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-slate-700 dark:text-slate-300">
          {lang === 'bn'
            ? 'এই কোম্পানির সরাসরি লগইন লিংক (কর্মীদের সাথে শেয়ার করুন):'
            : 'Direct company login link (share with employees):'}
        </span>
        <span className="font-mono text-orange-700 dark:text-orange-400 break-all">{companyLoginUrl}</span>
      </div>

      {/* Employee table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
              <th className="py-3 px-4">{lang === 'bn' ? 'নাম ও পদবি' : 'Name & Role'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'যোগাযোগ' : 'Contact'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'যোগদান' : 'Joined'}</th>
              <th className="py-3 px-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
              {isAdmin && <th className="py-3 px-4 text-right">{t(lang, 'edit')}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {directory.map((m) => {
              const pii = users.find((u) => u.uid === m.uid);
              return (
                <tr key={m.uid}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <Avatar src={m.avatarUrl} name={m.fullName} size="sm" />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{m.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {m.designation || '—'} · {roleLabel(m.role)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{deptLabel(m.departmentId)}</td>
                  <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                    {pii ? [pii.email, pii.phone].filter(Boolean).join(' · ') || '—' : '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500">{m.joinDate || '—'}</td>
                  <td className="py-3 px-4 text-xs">
                    {m.isActive ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <UserCheck className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                        <UserX className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'বন্ধ' : 'Inactive'}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => openEdit(m)} className={btnSecondaryCls + ' !py-1.5 !px-2.5 !text-xs'}>
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pending invites & Departments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="w-4 h-4 text-orange-600" />
            {lang === 'bn' ? 'ডিপার্টমেন্টসমূহ' : 'Departments'}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {departments.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between text-sm">
                <span className="font-medium">{lang === 'bn' ? d.nameBn : d.name}</span>
                <span className="text-xs text-slate-500">{lang === 'bn' ? d.name : d.nameBn}</span>
              </div>
            ))}
          </div>
          {isAdmin && (
            <form onSubmit={addDepartment} className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value={deptNameBn} onChange={(e) => setDeptNameBn(e.target.value)} placeholder="বাংলা নাম" className={inputCls} required />
              <input type="text" value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="English name" className={inputCls} required />
              <button type="submit" className={btnPrimaryCls + ' sm:col-span-2'}>{lang === 'bn' ? 'ডিপার্টমেন্ট যোগ করুন' : 'Add Department'}</button>
            </form>
          )}
        </div>

        {isAdmin && (
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold">
              {lang === 'bn' ? 'আমন্ত্রিত কর্মী (লগইন অপেক্ষমাণ)' : 'Pre-Registered Employees'}
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {invites.map((inv) => (
                <div key={inv.id} className="py-2.5 text-xs">
                  <p className="font-medium text-slate-900 dark:text-slate-100">{inv.fullName}</p>
                  <p className="text-slate-500 font-mono">
                    {inv.email} · {inv.designation || 'Member'} · {roleLabel(inv.role)}
                  </p>
                </div>
              ))}
              {invites.length === 0 && <p className="text-xs text-slate-500 py-4">{t(lang, 'noData')}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Add Employee Invite Modal */}
      <Modal open={inviteOpen} title={lang === 'bn' ? 'নতুন কর্মী যোগ করুন' : 'Pre-Register Employee'} onClose={() => setInviteOpen(false)}>
        <form onSubmit={submitInvite} className="space-y-4">
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'কর্মী এই ইমেইল দিয়ে অ্যাকাউন্ট খুলে বা লগইন করলে তার প্রোফাইল ও ডিপার্টমেন্ট স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
              : 'When the employee signs in with this email, their profile and department details attach automatically.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'} *</label>
              <input type="text" value={invName} onChange={(e) => setInvName(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} className={inputCls} required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ফোন' : 'Phone'}</label>
              <input type="tel" value={invPhone} onChange={(e) => setInvPhone(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'পদবি' : 'Designation'}</label>
              <input type="text" value={invDesig} onChange={(e) => setInvDesig(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}</label>
              <select value={invDept} onChange={(e) => setInvDept(e.target.value)} className={inputCls}>
                <option value="">{t(lang, 'none')}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{lang === 'bn' ? d.nameBn : d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'রোল' : 'Role'}</label>
              <select value={invRole} onChange={(e) => setInvRole(e.target.value as UserRole)} className={inputCls}>
                <option value="employee">{t(lang, 'roleEmployee')}</option>
                <option value="manager">{t(lang, 'roleManager')}</option>
                <option value="admin">{t(lang, 'roleAdmin')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'যোগদানের তারিখ' : 'Join Date'}</label>
              <input type="date" value={invJoin} onChange={(e) => setInvJoin(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>{t(lang, 'save')}</button>
          </div>
        </form>
      </Modal>

      {/* Edit Existing Member Modal */}
      <Modal open={Boolean(editTarget)} title={editTarget?.fullName || ''} onClose={() => setEditTarget(null)}>
        <form onSubmit={submitEdit} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'পদবি' : 'Designation'}</label>
            <input type="text" value={edDesig} onChange={(e) => setEdDesig(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}</label>
              <select value={edDept} onChange={(e) => setEdDept(e.target.value)} className={inputCls}>
                <option value="">{t(lang, 'none')}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{lang === 'bn' ? d.nameBn : d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'রোল' : 'Role'}</label>
              <select value={edRole} onChange={(e) => setEdRole(e.target.value as UserRole)} className={inputCls}>
                <option value="employee">{t(lang, 'roleEmployee')}</option>
                <option value="manager">{t(lang, 'roleManager')}</option>
                <option value="admin">{t(lang, 'roleAdmin')}</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={edActive} onChange={(e) => setEdActive(e.target.checked)} />
            <span>{lang === 'bn' ? 'অ্যাকাউন্ট সক্রিয় রাখুন' : 'Account active'}</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>{t(lang, 'save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
