import React from 'react';
import { Plus, ChevronLeft, ChevronRight, Trash2, ExternalLink } from 'lucide-react';
import { safeId, safeHttpUrl } from '../lib/supabase';
import { getCalendarDays, getDhakaDateStr, getWeekDays } from '../lib/dhaka';
import {
  createNotification,
  deleteContentItem,
  rescheduleContentItem,
  upsertContentItem,
} from '../lib/store';
import { t } from '../lib/i18n';
import { Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  ContentItem,
  ContentPlatform,
  ContentStatus,
  DirectoryMember,
  LangCode,
  UserProfile,
} from '../types';

const PLATFORMS: ContentPlatform[] = ['facebook', 'instagram', 'youtube', 'tiktok', 'website'];
const STATUSES: ContentStatus[] = ['idea', 'draft', 'review', 'approved', 'published'];

export function ContentCalendarView({
  lang,
  companyId,
  profile,
  directory,
  items,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  directory: DirectoryMember[];
  items: ContentItem[];
  onRefresh: () => Promise<void>;
}) {
  const [mode, setMode] = React.useState<'monthly' | 'weekly'>('monthly');
  const [platformFilter, setPlatformFilter] = React.useState<'all' | ContentPlatform>('all');
  const [anchorDate, setAnchorDate] = React.useState(getDhakaDateStr());
  const [dragItemId, setDragItemId] = React.useState<string | null>(null);
  const [hoverDate, setHoverDate] = React.useState<string | null>(null);
  const [localItems, setLocalItems] = React.useState<ContentItem[]>(items);

  React.useEffect(() => {
    setLocalItems(items);
  }, [items]);

  // Modal state
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ContentItem | null>(null);
  const [title, setTitle] = React.useState('');
  const [caption, setCaption] = React.useState('');
  const [platform, setPlatform] = React.useState<ContentPlatform>('facebook');
  const [mediaUrl, setMediaUrl] = React.useState('');
  const [publishDate, setPublishDate] = React.useState(getDhakaDateStr());
  const [publishTime, setPublishTime] = React.useState('19:00');
  const [status, setStatus] = React.useState<ContentStatus>('idea');
  const [assigneeId, setAssigneeId] = React.useState(profile.uid);
  const [saving, setSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState('');

  const statusText = (s: ContentStatus) =>
    s === 'idea'
      ? t(lang, 'contentIdea')
      : s === 'draft'
        ? t(lang, 'contentDraft')
        : s === 'review'
          ? t(lang, 'contentReview')
          : s === 'approved'
            ? t(lang, 'contentApproved')
            : t(lang, 'contentPublished');

  const statusTone = (s: ContentStatus) =>
    s === 'published'
      ? 'text-emerald-700 dark:text-emerald-400'
      : s === 'approved'
        ? 'text-orange-700 dark:text-orange-400'
        : s === 'review'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-slate-500 dark:text-slate-400';

  const platformTone = (p: ContentPlatform) =>
    p === 'facebook'
      ? 'text-blue-700 dark:text-blue-400'
      : p === 'instagram'
        ? 'text-pink-700 dark:text-pink-400'
        : p === 'youtube'
          ? 'text-red-700 dark:text-red-400'
          : p === 'tiktok'
            ? 'text-slate-900 dark:text-slate-200'
            : 'text-emerald-700 dark:text-emerald-400';

  const y = Number(anchorDate.slice(0, 4));
  const m0 = Number(anchorDate.slice(5, 7)) - 1;
  const cells = getCalendarDays(y, m0);
  const weekDays = getWeekDays(anchorDate);

  const headerTitle = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m0, 15)));

  const shiftAnchor = (dir: -1 | 1) => {
    const dt = new Date(`${anchorDate}T06:00:00Z`);
    if (mode === 'monthly') {
      dt.setUTCMonth(dt.getUTCMonth() + dir);
    } else {
      dt.setUTCDate(dt.getUTCDate() + dir * 7);
    }
    setAnchorDate(dt.toISOString().slice(0, 10));
  };

  const filtered = localItems.filter((it) => platformFilter === 'all' || it.platform === platformFilter);

  const openNew = (defaultDate?: string) => {
    setActionError('');
    setEditing(null);
    setTitle('');
    setCaption('');
    setPlatform('facebook');
    setMediaUrl('');
    setPublishDate(defaultDate || getDhakaDateStr());
    setPublishTime('19:00');
    setStatus('idea');
    setAssigneeId(profile.uid);
    setEditorOpen(true);
  };

  const openEdit = (it: ContentItem) => {
    setActionError('');
    setEditing(it);
    setTitle(it.title);
    setCaption(it.caption ?? '');
    setPlatform(it.platform);
    setMediaUrl(it.mediaUrl ?? '');
    setPublishDate(it.publishDate);
    setPublishTime(it.publishTime ?? '19:00');
    setStatus(it.status);
    setAssigneeId(it.assigneeId ?? profile.uid);
    setEditorOpen(true);
  };

  const handleDropToDate = async (targetDate: string) => {
    setHoverDate(null);
    if (!dragItemId) return;
    const item = localItems.find((i) => i.id === dragItemId);
    setDragItemId(null);
    if (!item || item.publishDate === targetDate) return;

    const prev = [...localItems];
    setLocalItems((curr) => curr.map((i) => (i.id === item.id ? { ...i, publishDate: targetDate } : i)));
    try {
      setActionError('');
      await rescheduleContentItem(companyId, item.id, targetDate);
      await onRefresh();
    } catch (err) {
      setLocalItems(prev);
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setActionError('');
    const member = directory.find((d) => d.uid === assigneeId);
    try {
      const id = editing ? editing.id : safeId('cnt');
      await upsertContentItem(companyId, {
        id,
        title: title.trim().slice(0, 200),
        caption: caption.trim().slice(0, 3000),
        platform,
        mediaUrl: mediaUrl.trim().slice(0, 600),
        publishDate,
        publishTime,
        status,
        assigneeId,
        assigneeName: member?.fullName ?? profile.fullName,
        departmentId: member?.departmentId ?? '',
        createdBy: editing ? editing.createdBy : profile.uid,
      });
      if (!editing && assigneeId && assigneeId !== profile.uid) {
        await createNotification(companyId, {
          userId: assigneeId,
          type: 'content',
          title: lang === 'bn' ? 'নতুন কনটেন্ট শিডিউল' : 'New Content Assigned',
          message: `${title.trim()} (${platform} · ${publishDate})`,
          linkView: 'content',
          emailQueued: true,
        });
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setActionError('');
    try {
      await deleteContentItem(companyId, id);
      setEditorOpen(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderCard = (it: ContentItem) => (
    <div
      key={it.id}
      draggable
      onDragStart={() => setDragItemId(it.id)}
      onClick={(e) => {
        e.stopPropagation();
        openEdit(it);
      }}
      className="text-left p-2 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 cursor-grab active:cursor-grabbing space-y-0.5"
    >
      <p className="text-[11px] font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-tight">
        {it.title}
      </p>
      <p className="text-[10px] text-slate-500 dark:text-slate-400">
        <span className={`capitalize font-medium ${platformTone(it.platform)}`}>{it.platform}</span>
        {it.publishTime ? ` · ${it.publishTime}` : ''} ·{' '}
        <span className={statusTone(it.status)}>{statusText(it.status)}</span>
      </p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(['monthly', 'weekly'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === k
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {k === 'monthly' ? (lang === 'bn' ? 'মাসিক' : 'Monthly') : lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 px-1">
            <button type="button" onClick={() => shiftAnchor(-1)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold px-2 min-w-[116px] text-center">{headerTitle}</span>
            <button type="button" onClick={() => shiftAnchor(1)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | ContentPlatform)}
            className={`${inputCls} !w-36`}
          >
            <option value="all">{t(lang, 'all')} Platform</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p} className="capitalize">{p}</option>
            ))}
          </select>
        </div>

        <button type="button" onClick={() => openNew()} className={btnPrimaryCls}>
          <Plus className="w-4 h-4" />
          {lang === 'bn' ? 'নতুন কনটেন্ট' : 'New Content'}
        </button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {lang === 'bn'
          ? 'টিপস: যেকোনো কনটেন্ট কার্ড টেনে (drag-and-drop) অন্য তারিখে ছেড়ে দিলে তারিখটি সাথে সাথে পরিবর্তন হবে।'
          : 'Tip: Drag and drop any content card onto another date cell to reschedule instantly.'}
      </p>

      {actionError && !editorOpen && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="underline shrink-0 cursor-pointer">
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      {mode === 'monthly' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <div className="min-w-[720px] grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-800">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="bg-slate-50 dark:bg-slate-900 py-2 text-center text-xs font-medium text-slate-500">
                {d}
              </div>
            ))}
            {cells.map((cell) => {
              const dayItems = filtered.filter((it) => it.publishDate === cell.dateStr);
              const isToday = cell.dateStr === getDhakaDateStr();
              return (
                <div
                  key={cell.dateStr}
                  onClick={() => openNew(cell.dateStr)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoverDate(cell.dateStr);
                  }}
                  onDragLeave={() => setHoverDate(null)}
                  onDrop={() => handleDropToDate(cell.dateStr)}
                  className={`min-h-[110px] p-1.5 space-y-1.5 cursor-pointer transition-colors ${
                    hoverDate === cell.dateStr
                      ? 'bg-orange-50 dark:bg-orange-950/40'
                      : 'bg-white dark:bg-slate-950'
                  } ${cell.inMonth ? '' : 'opacity-45'}`}
                >
                  <p className={`text-[11px] font-mono tabular-nums ${isToday ? 'text-orange-600 dark:text-orange-400 font-bold' : 'text-slate-500'}`}>
                    {cell.day}
                  </p>
                  <div className="space-y-1">{dayItems.map(renderCard)}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((wd) => {
            const dayItems = filtered.filter((it) => it.publishDate === wd.dateStr);
            return (
              <div
                key={wd.dateStr}
                onClick={() => openNew(wd.dateStr)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverDate(wd.dateStr);
                }}
                onDragLeave={() => setHoverDate(null)}
                onDrop={() => handleDropToDate(wd.dateStr)}
                className={`min-h-[240px] rounded-xl border p-3 space-y-2.5 cursor-pointer transition-colors ${
                  hoverDate === wd.dateStr
                    ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {lang === 'bn' ? wd.labelBn : wd.labelEn}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500">{wd.day}</span>
                </div>
                <div className="space-y-2">{dayItems.map(renderCard)}</div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={editorOpen}
        title={editing ? (lang === 'bn' ? 'কনটেন্ট সম্পাদনা' : 'Edit Content') : lang === 'bn' ? 'নতুন কনটেন্ট যোগ' : 'Schedule Content'}
        onClose={() => setEditorOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'শিরোনাম' : 'Title'} *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} required maxLength={200} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Platform</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value as ContentPlatform)} className={inputCls}>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p} className="capitalize">{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as ContentStatus)} className={inputCls}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{statusText(s)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'প্রকাশের তারিখ' : 'Publish Date'}</label>
              <input type="date" value={publishDate} onChange={(e) => setPublishDate(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'প্রকাশের সময়' : 'Publish Time'}</label>
              <input type="time" value={publishTime} onChange={(e) => setPublishTime(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'ক্যাপশন' : 'Caption'}</label>
            <textarea rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} className={inputCls} maxLength={3000} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ছবি/ভিডিও লিংক' : 'Media URL'}</label>
              <input type="url" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." className={inputCls} maxLength={600} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'দায়িত্বপ্রাপ্ত ব্যক্তি' : 'Assignee'}</label>
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={inputCls}>
                {directory.filter((m) => m.isActive).map((m) => (
                  <option key={m.uid} value={m.uid}>{m.fullName}</option>
                ))}
              </select>
            </div>
          </div>

          {mediaUrl && /^https?:\/\//i.test(mediaUrl) && (
            <a href={safeHttpUrl(mediaUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-orange-600 hover:underline">
              <ExternalLink className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'মিডিয়া লিংক দেখুন' : 'Open media link'}
            </a>
          )}

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {editing ? (
              <button
                type="button"
                onClick={() => handleDelete(editing.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t(lang, 'delete')}
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditorOpen(false)} className={btnSecondaryCls}>
                {t(lang, 'cancel')}
              </button>
              <button type="submit" disabled={saving} className={btnPrimaryCls}>
                {t(lang, 'save')}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
