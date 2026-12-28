import React from 'react';
import { Plus, Pin, Trash2 } from 'lucide-react';
import { safeId } from '../lib/supabase';
import { createNotice, createNotification, deleteNotice, updateNoticePin } from '../lib/store';
import { formatTimestamp } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { EmptyState, Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type { Department, DirectoryMember, LangCode, Notice, UserProfile } from '../types';

export function NoticesView({
  lang,
  companyId,
  profile,
  directory,
  departments,
  notices,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  directory: DirectoryMember[];
  departments: Department[];
  notices: Notice[];
  onRefresh: () => Promise<void>;
}) {
  const canPost = profile.role === 'admin' || profile.role === 'manager';
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [isPinned, setIsPinned] = React.useState(false);
  const [targetDept, setTargetDept] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState('');

  const visibleNotices = notices.filter(
    (n) => !n.targetDepartmentId || profile.role === 'admin' || n.targetDepartmentId === profile.departmentId,
  );

  const submitNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    setActionError('');
    try {
      const id = safeId('ntc');
      await createNotice(companyId, {
        id,
        title: title.trim().slice(0, 200),
        body: body.trim().slice(0, 4000),
        isPinned,
        targetDepartmentId: targetDept,
        createdBy: profile.uid,
        createdByName: profile.fullName,
      });
      const recipients = directory.filter(
        (m) => m.isActive && m.uid !== profile.uid && (!targetDept || m.departmentId === targetDept),
      );
      for (const r of recipients.slice(0, 20)) {
        await createNotification(companyId, {
          userId: r.uid,
          type: 'notice',
          title: lang === 'bn' ? 'নতুন অফিস নোটিশ' : 'New Announcement',
          message: title.trim(),
          linkView: 'notices',
          emailQueued: true,
        });
      }
      setOpen(false);
      setTitle('');
      setBody('');
      setIsPinned(false);
      setTargetDept('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (n: Notice) => {
    setActionError('');
    try {
      await updateNoticePin(companyId, n.id, !n.isPinned);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const removeNotice = async (id: string) => {
    setActionError('');
    try {
      await deleteNotice(companyId, id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t(lang, 'navNotices')}</h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn' ? 'কোম্পানির গুরুত্বপূর্ণ ঘোষণা ও আপডেট' : 'Company announcements and updates'}
          </p>
        </div>
        {canPost && (
          <button type="button" onClick={() => { setActionError(''); setOpen(true); }} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            {lang === 'bn' ? 'নতুন নোটিশ' : 'Post Notice'}
          </button>
        )}
      </div>

      {actionError && !open && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="underline shrink-0 cursor-pointer">
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      {visibleNotices.length === 0 ? (
        <EmptyState title={t(lang, 'noData')} />
      ) : (
        <div className="space-y-3">
          {visibleNotices.map((n) => (
            <article key={n.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {n.isPinned && <Pin className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />}
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{n.title}</h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {n.createdByName} · {formatTimestamp(n.createdAt, lang)}
                  </p>
                </div>
                {canPost && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => togglePin(n)} className="p-2 rounded-lg text-slate-400 hover:text-orange-600 cursor-pointer" title="Pin">
                      <Pin className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => removeNotice(n.id)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer" title={t(lang, 'delete')}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {n.body}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal open={open} title={lang === 'bn' ? 'নতুন নোটিশ প্রকাশ' : 'Post Announcement'} onClose={() => setOpen(false)}>
        <form onSubmit={submitNotice} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'শিরোনাম' : 'Title'} *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} required maxLength={200} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'বিস্তারিত' : 'Message'} *</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className={inputCls} required maxLength={4000} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'কার জন্য?' : 'Target Department'}</label>
              <select value={targetDept} onChange={(e) => setTargetDept(e.target.value)} className={inputCls}>
                <option value="">{lang === 'bn' ? 'সবাই' : 'Everyone'}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{lang === 'bn' ? d.nameBn : d.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm pt-5 cursor-pointer">
              <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
              <span>{lang === 'bn' ? 'শীর্ষে পিন করুন' : 'Pin to top'}</span>
            </label>
          </div>
          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>{t(lang, 'save')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
