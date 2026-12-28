import React from 'react';
import {
  Plus,
  UserCheck,
  UserX,
  Edit3,
  Building2,
  Copy,
  Check,
  Trash2,
  X,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import {
  createEmployeeAuthAccount,
  formatAccountIdentifier,
  generateStrongPassword,
  parseLoginIdentifier,
} from '../lib/supabase';
import {
  adminActivateCreatedMember,
  adminResetMemberPassword,
  createDepartment,
  deleteDepartment,
  deleteInvite,
  removeCompanyMember,
  updateDepartment,
  updateMemberAdmin,
  upsertInvite,
} from '../lib/store';
import { buildCompanyUrl, getDhakaDateStr } from '../lib/dhaka';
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

interface CredentialPreview {
  fullName: string;
  identifier: string;
  password: string;
  loginUrl: string;
  note?: string;
}

export function EmployeesView({
  lang,
  companyId,
  companySlug,
  companyOwnerUid,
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
  companyOwnerUid?: string;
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
  const [removeTarget, setRemoveTarget] = React.useState<DirectoryMember | null>(null);
  const [credPreview, setCredPreview] = React.useState<CredentialPreview | null>(null);
  const [showCredPass, setShowCredPass] = React.useState(true);
  const [copiedField, setCopiedField] = React.useState<'all' | 'email' | 'pass' | 'url' | null>(null);

  const [deptName, setDeptName] = React.useState('');
  const [deptNameBn, setDeptNameBn] = React.useState('');
  const [editingDept, setEditingDept] = React.useState<Department | null>(null);
  const [edDeptName, setEdDeptName] = React.useState('');
  const [edDeptNameBn, setEdDeptNameBn] = React.useState('');
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [actionError, setActionError] = React.useState('');
  const [actionSuccess, setActionSuccess] = React.useState('');
  const [confirmRemoveMember, setConfirmRemoveMember] = React.useState(false);

  // Add Employee form (supports direct Email/Phone + Password creation)
  const [invEmail, setInvEmail] = React.useState('');
  const [invPassword, setInvPassword] = React.useState('');
  const [showInvPassword, setShowInvPassword] = React.useState(false);
  const [invName, setInvName] = React.useState('');
  const [invPhone, setInvPhone] = React.useState('');
  const [invDesig, setInvDesig] = React.useState('');
  const [invDept, setInvDept] = React.useState('');
  const [invRole, setInvRole] = React.useState<UserRole>('employee');
  const [invJoin, setInvJoin] = React.useState(getDhakaDateStr());
  const [saving, setSaving] = React.useState(false);

  // Edit member form + Reset Password
  const [edRole, setEdRole] = React.useState<UserRole>('employee');
  const [edDesig, setEdDesig] = React.useState('');
  const [edDept, setEdDept] = React.useState('');
  const [edActive, setEdActive] = React.useState(true);
  const [resetPass, setResetPass] = React.useState('');
  const [showResetPass, setShowResetPass] = React.useState(false);
  const [resettingPass, setResettingPass] = React.useState(false);

  const companyLoginUrl = buildCompanyUrl(companySlug);

  const deptLabel = (id?: string) => {
    if (!id) return '—';
    const d = departments.find((x) => x.id === id);
    return d ? (lang === 'bn' ? d.nameBn : d.name) : '—';
  };

  const roleLabel = (r: UserRole) =>
    r === 'admin' ? t(lang, 'roleAdmin') : r === 'manager' ? t(lang, 'roleManager') : t(lang, 'roleEmployee');

  const canManageMember = (m: DirectoryMember) =>
    isAdmin && m.uid !== profile.uid && (!companyOwnerUid || m.uid !== companyOwnerUid);

  const mapAdminError = (raw: string): string => {
    if (raw === 'INVALID_EMAIL') {
      return lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Please enter a valid email address.';
    }
    if (raw === 'INVALID_PHONE') {
      return lang === 'bn'
        ? 'সঠিক ফোন নম্বর দিন (যেমন: 017XXXXXXXX)।'
        : 'Please enter a valid phone number (e.g. 017XXXXXXXX).';
    }
    if (raw.includes('MULTI_COMPANY_USER')) {
      return lang === 'bn'
        ? 'এই কর্মী একাধিক কোম্পানিতে যুক্ত থাকায় নিরাপত্তা কারণে এখান থেকে তার পাসওয়ার্ড পরিবর্তন করা যাবে না।'
        : 'For security, passwords cannot be reset here for users who belong to multiple companies.';
    }
    if (raw.includes('CANNOT_RESET_OWNER')) {
      return lang === 'bn'
        ? 'কোম্পানির মালিকের পাসওয়ার্ড এখান থেকে পরিবর্তন করা যাবে না।'
        : 'The company owner password cannot be reset here.';
    }
    if (raw.includes('admin_reset_member_password') || raw.toLowerCase().includes('could not find the function')) {
      return lang === 'bn'
        ? 'এই ফিচারটির জন্য Supabase SQL Editor-এ নতুন supabase/schema.sql একবার রান করুন।'
        : 'Please run the updated supabase/schema.sql once in Supabase SQL Editor to enable this feature.';
    }
    return raw;
  };

  const copyText = async (text: string, field: 'all' | 'email' | 'pass' | 'url') => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  const copyLoginUrl = async () => {
    await navigator.clipboard.writeText(companyLoginUrl);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const openAddEmployee = () => {
    setActionError('');
    setActionSuccess('');
    setInvName('');
    setInvEmail('');
    setInvPassword(generateStrongPassword(10));
    setShowInvPassword(true);
    setInvPhone('');
    setInvDesig('');
    setInvDept('');
    setInvRole('employee');
    setInvJoin(getDhakaDateStr());
    setInviteOpen(true);
  };

  const submitCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invEmail.trim() || !invName.trim() || !invPassword) return;
    if (invPassword.length < 6) {
      setActionError(lang === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.');
      return;
    }
    setActionError('');
    setActionSuccess('');
    setSaving(true);
    try {
      const parsed = parseLoginIdentifier(invEmail);
      const displayIdentifier = parsed.isPhone ? parsed.displayPhone : parsed.authEmail;
      const effectivePhone = parsed.isPhone ? parsed.displayPhone : invPhone.trim().slice(0, 40);

      const authRes = await createEmployeeAuthAccount(invEmail, invPassword, invName);

      if (authRes.alreadyExists || !authRes.uid) {
        // Account already exists in Supabase Auth -> save as pre-registered invite so they join automatically on login
        await upsertInvite(companyId, {
          email: parsed.authEmail,
          fullName: invName.trim().slice(0, 120),
          phone: effectivePhone,
          designation: invDesig.trim().slice(0, 120),
          departmentId: invDept,
          role: invRole,
          joinDate: invJoin,
          createdBy: profile.uid,
        });
        setInviteOpen(false);
        setActionSuccess(
          lang === 'bn'
            ? `"${invName.trim()}"-এর ইমেইল/ফোন (${displayIdentifier}) আগে থেকেই নিবন্ধিত ছিল। ইনভাইট হিসেবে যুক্ত করা হয়েছে—সে তার আগের পাসওয়ার্ড দিয়ে লগইন করলেই এই কোম্পানিতে ঢুকতে পারবে।`
            : `"${invName.trim()}" (${displayIdentifier}) already had an account and has been added as a pre-registered invite.`,
        );
        await onRefresh();
        return;
      }

      const actRes = await adminActivateCreatedMember(companyId, {
        uid: authRes.uid,
        email: parsed.authEmail,
        phone: effectivePhone,
        fullName: invName.trim().slice(0, 120),
        designation: invDesig.trim().slice(0, 120),
        departmentId: invDept,
        role: invRole,
        joinDate: invJoin,
      });

      const createdCred: CredentialPreview = {
        fullName: invName.trim().slice(0, 120),
        identifier: displayIdentifier,
        password: invPassword,
        loginUrl: companyLoginUrl,
        note: actRes.activatedDirectly
          ? undefined
          : lang === 'bn'
            ? 'সর্বোচ্চ সুবিধার জন্য Supabase-এ নতুন schema.sql রান করুন অথবা Confirm email অপশনটি Off রাখুন।'
            : 'For instant login without email confirmation, run the updated schema.sql in Supabase or turn off Confirm email.',
      };

      setInviteOpen(false);
      setCredPreview(createdCred);
      setShowCredPass(true);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(mapAdminError(msg));
    } finally {
      setSaving(false);
    }
  };

  const removeInvite = async (inv: EmployeeInvite) => {
    setActionError('');
    try {
      await deleteInvite(companyId, inv.id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const openEdit = (m: DirectoryMember) => {
    setEditTarget(m);
    setEdRole(m.role);
    setEdDesig(m.designation ?? '');
    setEdDept(m.departmentId ?? '');
    setEdActive(m.isActive);
    setResetPass('');
    setShowResetPass(false);
    setConfirmRemoveMember(false);
    setActionError('');
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setActionError('');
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
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResetMemberPassword = async () => {
    if (!editTarget || !canManageMember(editTarget)) return;
    if (resetPass.length < 6) {
      setActionError(lang === 'bn' ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।' : 'New password must be at least 6 characters.');
      return;
    }
    setActionError('');
    setResettingPass(true);
    try {
      await adminResetMemberPassword(companyId, editTarget.uid, resetPass);
      const pii = users.find((u) => u.uid === editTarget.uid);
      const displayId = pii?.email ? formatAccountIdentifier(pii.email) : (pii?.phone || editTarget.fullName);
      const preview: CredentialPreview = {
        fullName: editTarget.fullName,
        identifier: displayId,
        password: resetPass,
        loginUrl: companyLoginUrl,
      };
      setEditTarget(null);
      setResetPass('');
      setCredPreview(preview);
      setShowCredPass(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(mapAdminError(msg));
    } finally {
      setResettingPass(false);
    }
  };

  const confirmRemove = async (target: DirectoryMember) => {
    if (!canManageMember(target)) return;
    setActionError('');
    setSaving(true);
    try {
      const pii = users.find((u) => u.uid === target.uid);
      await removeCompanyMember(companyId, target.uid, pii?.email);
      setEditTarget(null);
      setRemoveTarget(null);
      setConfirmRemoveMember(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const addDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptNameBn.trim()) return;
    setActionError('');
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
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const startEditDept = (d: Department) => {
    setEditingDept(d);
    setEdDeptName(d.name);
    setEdDeptNameBn(d.nameBn);
    setActionError('');
  };

  const saveEditDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept || !edDeptName.trim() || !edDeptNameBn.trim()) return;
    setActionError('');
    try {
      await updateDepartment(companyId, editingDept.id, {
        name: edDeptName,
        nameBn: edDeptNameBn,
      });
      setEditingDept(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const removeDepartment = async (d: Department) => {
    setActionError('');
    try {
      await deleteDepartment(companyId, d.id);
      if (invDept === d.id) setInvDept('');
      if (edDept === d.id) setEdDept('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const formatShareBundle = (c: CredentialPreview) =>
    lang === 'bn'
      ? `নাম: ${c.fullName}\nলগইন লিংক: ${c.loginUrl}\nইমেইল/ফোন: ${c.identifier}\nপাসওয়ার্ড: ${c.password}`
      : `Name: ${c.fullName}\nLogin URL: ${c.loginUrl}\nEmail/Phone: ${c.identifier}\nPassword: ${c.password}`;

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
            <button type="button" onClick={openAddEmployee} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'নতুন কর্মী যোগ করুন' : 'Add Employee'}
            </button>
          </div>
        )}
      </div>

      {actionError && !inviteOpen && !editTarget && !removeTarget && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="p-0.5 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{actionSuccess}</span>
          <button type="button" onClick={() => setActionSuccess('')} className="p-0.5 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-slate-700 dark:text-slate-300">
          {lang === 'bn'
            ? 'কর্মীদের লগইন লিংক (ইমেইল ও পাসওয়ার্ডের সাথে শেয়ার করুন):'
            : 'Employee Login Link (share with email & password):'}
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
              {isAdmin && <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {directory.map((m) => {
              const pii = users.find((u) => u.uid === m.uid);
              const contactText = pii
                ? [pii.email ? formatAccountIdentifier(pii.email) : '', pii.phone && !pii.email.endsWith('@phone.kajghor.app') ? pii.phone : '']
                    .filter(Boolean)
                    .join(' · ') || '—'
                : '—';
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
                  <td className="py-3 px-4 text-xs text-slate-500 font-mono">{contactText}</td>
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
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className={btnSecondaryCls + ' !py-1.5 !px-2.5 !text-xs'}
                          title={t(lang, 'edit')}
                          aria-label={t(lang, 'edit')}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {canManageMember(m) && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError('');
                              setRemoveTarget(m);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            title={lang === 'bn' ? 'কর্মী রিমুভ করুন' : 'Remove Employee'}
                            aria-label={lang === 'bn' ? 'কর্মী রিমুভ করুন' : 'Remove Employee'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Departments & Pre-Registered Invites */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="w-4 h-4 text-orange-600" />
            {lang === 'bn' ? 'ডিপার্টমেন্টসমূহ' : 'Departments'}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {departments.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                {editingDept?.id === d.id ? (
                  <form onSubmit={saveEditDept} className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={edDeptNameBn}
                      onChange={(e) => setEdDeptNameBn(e.target.value)}
                      className={inputCls}
                      placeholder="বাংলা নাম"
                      required
                    />
                    <input
                      type="text"
                      value={edDeptName}
                      onChange={(e) => setEdDeptName(e.target.value)}
                      className={inputCls}
                      placeholder="English name"
                      required
                    />
                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => setEditingDept(null)} className={btnSecondaryCls + ' !py-1 !px-2.5 !text-xs'}>
                        {t(lang, 'cancel')}
                      </button>
                      <button type="submit" className={btnPrimaryCls + ' !py-1 !px-2.5 !text-xs'}>
                        {t(lang, 'save')}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{lang === 'bn' ? d.nameBn : d.name}</p>
                      <p className="text-xs text-slate-500 truncate">{lang === 'bn' ? d.name : d.nameBn}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditDept(d)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title={t(lang, 'edit')}
                          aria-label={t(lang, 'edit')}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeDepartment(d)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          title={t(lang, 'delete')}
                          aria-label={t(lang, 'delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
            {departments.length === 0 && <p className="text-xs text-slate-500 py-4">{t(lang, 'noData')}</p>}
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
                <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{inv.fullName}</p>
                    <p className="text-slate-500 font-mono truncate">
                      {formatAccountIdentifier(inv.email)} · {inv.designation || 'Member'} · {roleLabel(inv.role)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeInvite(inv)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    title={t(lang, 'delete')}
                    aria-label={t(lang, 'delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {invites.length === 0 && <p className="text-xs text-slate-500 py-4">{t(lang, 'noData')}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Add Employee Modal (with password creation) */}
      <Modal
        open={inviteOpen}
        title={lang === 'bn' ? 'নতুন কর্মী অ্যাকাউন্ট তৈরি করুন' : 'Create Employee Account'}
        onClose={() => setInviteOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={submitCreateEmployee} className="space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            {lang === 'bn'
              ? 'কর্মীর জন্য ইমেইল/ফোন ও পাসওয়ার্ড সেট করে অ্যাকাউন্ট তৈরি করুন। তৈরি হওয়ার পরই আপনি লগইন তথ্য কপি করে কর্মীকে দিতে পারবেন।'
              : 'Create a login account with email/phone and password. You can immediately copy the credentials to share with your employee.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'} *</label>
              <input type="text" value={invName} onChange={(e) => setInvName(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ইমেইল বা ফোন নম্বর' : 'Email or Phone'} *</label>
              <input
                type="text"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                className={inputCls}
                placeholder="name@company.com / 017XXXXXXXX"
                required
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={labelCls + ' !mb-0'}>{lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'} *</label>
              <button
                type="button"
                onClick={() => {
                  setInvPassword(generateStrongPassword(10));
                  setShowInvPassword(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                {lang === 'bn' ? 'অটো জেনারেট' : 'Generate'}
              </button>
            </div>
            <div className="relative">
              <input
                type={showInvPassword ? 'text' : 'password'}
                value={invPassword}
                onChange={(e) => setInvPassword(e.target.value)}
                className={`${inputCls} pr-10 font-mono`}
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowInvPassword((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showInvPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {lang === 'bn'
                ? 'নিরাপত্তার জন্য পাসওয়ার্ড ডাটাবেজে পাঠ্য আকারে সেভ হয় না—তৈরির সাথে সাথেই কপি করে রাখুন। পরে এডিট থেকে নতুন পাসওয়ার্ড দিতে পারবেন।'
                : 'Passwords are encrypted and never stored in readable form—copy right after creating, or reset anytime from Edit.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ফোন (ঐচ্ছিক)' : 'Phone (optional)'}</label>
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
          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>
              {saving ? (lang === 'bn' ? 'তৈরি হচ্ছে...' : 'Creating...') : (lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account')}
            </button>
          </div>
        </form>
      </Modal>

      {/* One-time Credentials Copy Modal (shown after create or password reset) */}
      <Modal
        open={Boolean(credPreview)}
        title={lang === 'bn' ? 'কর্মীর লগইন তথ্য (কপি করে দিন)' : 'Employee Login Credentials'}
        onClose={() => setCredPreview(null)}
        maxWidth="max-w-md"
      >
        {credPreview && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {lang === 'bn'
                ? `${credPreview.fullName}-এর লগইন তথ্য প্রস্তুত! নিচের তথ্য কপি করে কর্মীকে পাঠিয়ে দিন।`
                : `Credentials ready for ${credPreview.fullName}. Copy and share them with your employee now.`}
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">{lang === 'bn' ? 'লগইন লিংক' : 'Login URL'}</p>
                  <p className="font-mono text-orange-600 dark:text-orange-400 break-all">{credPreview.loginUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(credPreview.loginUrl, 'url')}
                  className="p-1.5 rounded text-slate-500 hover:text-orange-600 cursor-pointer shrink-0"
                >
                  {copiedField === 'url' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">{lang === 'bn' ? 'ইমেইল / ফোন' : 'Email / Phone'}</p>
                  <p className="font-mono text-slate-900 dark:text-slate-100 break-all">{credPreview.identifier}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(credPreview.identifier, 'email')}
                  className="p-1.5 rounded text-slate-500 hover:text-orange-600 cursor-pointer shrink-0"
                >
                  {copiedField === 'email' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">{lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 break-all">
                    {showCredPass ? credPreview.password : '••••••••••'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCredPass((s) => !s)}
                    className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    {showCredPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(credPreview.password, 'pass')}
                    className="p-1.5 rounded text-slate-500 hover:text-orange-600 cursor-pointer"
                  >
                    {copiedField === 'pass' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {credPreview.note && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">{credPreview.note}</p>
            )}

            <p className="text-[11px] text-slate-500">
              {lang === 'bn'
                ? 'এই মডালটি বন্ধ করলে নিরাপত্তার কারণে পাসওয়ার্ডটি আর দেখা যাবে না। প্রয়োজনে পরে কর্মীর এডিট থেকে নতুন পাসওয়ার্ড সেট করতে পারবেন।'
                : 'Once closed, this password will not be visible again for security. You can set a new password anytime via Edit.'}
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void copyText(formatShareBundle(credPreview), 'all')}
                className={btnPrimaryCls}
              >
                {copiedField === 'all' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedField === 'all'
                  ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!')
                  : (lang === 'bn' ? 'সব তথ্য কপি করুন' : 'Copy All')}
              </button>
              <button type="button" onClick={() => setCredPreview(null)} className={btnSecondaryCls}>
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Existing Member Modal (includes Set New Password + Remove) */}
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

          {/* Reset / Set New Password for single-company non-owner members */}
          {editTarget && canManageMember(editTarget) && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <KeyRound className="w-3.5 h-3.5 text-orange-600" />
                  {lang === 'bn' ? 'নতুন পাসওয়ার্ড সেট করুন' : 'Set New Password'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResetPass(generateStrongPassword(10));
                    setShowResetPass(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {lang === 'bn' ? 'অটো জেনারেট' : 'Generate'}
                </button>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showResetPass ? 'text' : 'password'}
                    value={resetPass}
                    onChange={(e) => setResetPass(e.target.value)}
                    placeholder={lang === 'bn' ? 'কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড' : 'New password (min 6 chars)'}
                    className={`${inputCls} pr-9 font-mono text-xs`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPass((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showResetPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={resettingPass || resetPass.length < 6}
                  onClick={() => void handleResetMemberPassword()}
                  className={btnSecondaryCls + ' !text-xs whitespace-nowrap'}
                >
                  {resettingPass
                    ? '...'
                    : (lang === 'bn' ? 'পাসওয়ার্ড দিন' : 'Set Password')}
                </button>
              </div>
            </div>
          )}

          {actionError && <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              {editTarget && canManageMember(editTarget) && (
                !confirmRemoveMember ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveMember(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'কোম্পানি থেকে রিমুভ' : 'Remove Member'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void confirmRemove(editTarget)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
                    >
                      {lang === 'bn' ? 'হ্যাঁ, রিমুভ করুন' : 'Confirm Remove'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveMember(false)}
                      className="text-xs text-slate-500 hover:underline cursor-pointer"
                    >
                      {t(lang, 'cancel')}
                    </button>
                  </div>
                )
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
              <button type="submit" disabled={saving} className={btnPrimaryCls}>{t(lang, 'save')}</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Direct Remove Member Confirmation Modal */}
      <Modal
        open={Boolean(removeTarget)}
        title={lang === 'bn' ? 'কর্মী রিমুভ নিশ্চিত করুন' : 'Remove Employee'}
        onClose={() => setRemoveTarget(null)}
        maxWidth="max-w-sm"
      >
        {removeTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? `আপনি কি নিশ্চিতভাবে "${removeTarget.fullName}"-কে এই কোম্পানি থেকে রিমুভ করতে চান? রিমুভ করলে সে আর এই ওয়ার্কস্পেসে লগইন করতে পারবে না।`
                : `Are you sure you want to remove "${removeTarget.fullName}" from this company? They will lose access immediately.`}
            </p>
            {actionError && <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRemoveTarget(null)} className={btnSecondaryCls}>
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void confirmRemove(removeTarget)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-medium cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                {lang === 'bn' ? 'রিমুভ করুন' : 'Remove'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
