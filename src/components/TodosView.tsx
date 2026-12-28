import React from 'react';
import { Plus, Trash2, CheckSquare, Square, Repeat, Edit3, Bell } from 'lucide-react';
import { safeId } from '../lib/supabase';
import { upsertTodo, deleteTodo } from '../lib/store';
import { getDhakaDateStr, nextRecurringDate, isOverdue } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { EmptyState, Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type { LangCode, TodoChecklistItem, TodoItem, TodoPriority, TodoRecurrence, UserProfile } from '../types';

export function TodosView({
  lang,
  companyId,
  profile,
  todos,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  todos: TodoItem[];
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = React.useState<'active' | 'done' | 'all'>('active');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TodoItem | null>(null);
  const [title, setTitle] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [priority, setPriority] = React.useState<TodoPriority>('medium');
  const [dueDate, setDueDate] = React.useState(getDhakaDateStr());
  const [reminderAt, setReminderAt] = React.useState('');
  const [recurrence, setRecurrence] = React.useState<TodoRecurrence>('none');
  const [checklist, setChecklist] = React.useState<TodoChecklistItem[]>([]);
  const [checkDraft, setCheckDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [actionError, setActionError] = React.useState('');

  const openNew = () => {
    setActionError('');
    setEditing(null);
    setTitle('');
    setNotes('');
    setPriority('medium');
    setDueDate(getDhakaDateStr());
    setReminderAt('');
    setRecurrence('none');
    setChecklist([]);
    setCheckDraft('');
    setModalOpen(true);
  };

  const openEdit = (item: TodoItem) => {
    setActionError('');
    setEditing(item);
    setTitle(item.title);
    setNotes(item.notes ?? '');
    setPriority(item.priority);
    setDueDate(item.dueDate ?? '');
    setReminderAt(item.reminderAt ?? '');
    setRecurrence(item.recurrence);
    setChecklist(item.checklist ?? []);
    setCheckDraft('');
    setModalOpen(true);
  };

  const addCheckItem = () => {
    const text = checkDraft.trim();
    if (!text || checklist.length >= 30) return;
    setChecklist((prev) => [...prev, { id: safeId('chk'), text, done: false }]);
    setCheckDraft('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setActionError('');
    try {
      await upsertTodo(companyId, {
        id: editing ? editing.id : safeId('todo'),
        userId: profile.uid,
        title: title.trim().slice(0, 200),
        notes: notes.trim().slice(0, 2000),
        priority,
        dueDate,
        reminderAt,
        recurrence,
        checklist: checklist.slice(0, 30),
        isCompleted: editing ? editing.isCompleted : false,
      });
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (item: TodoItem) => {
    const nextDone = !item.isCompleted;
    setActionError('');
    try {
      await upsertTodo(companyId, {
        id: item.id,
        userId: item.userId,
        title: item.title,
        notes: item.notes ?? '',
        priority: item.priority,
        dueDate: item.dueDate ?? '',
        reminderAt: item.reminderAt ?? '',
        recurrence: item.recurrence,
        checklist: item.checklist ?? [],
        isCompleted: nextDone,
      });
      if (nextDone && item.recurrence !== 'none') {
        await upsertTodo(companyId, {
          id: safeId('todo'),
          userId: profile.uid,
          title: item.title,
          notes: item.notes ?? '',
          priority: item.priority,
          dueDate: nextRecurringDate(item.dueDate, item.recurrence),
          reminderAt: item.reminderAt ?? '',
          recurrence: item.recurrence,
          checklist: (item.checklist ?? []).map((c) => ({ ...c, done: false })),
          isCompleted: false,
        });
      }
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const toggleChecklistRow = async (item: TodoItem, chkId: string) => {
    const updated = (item.checklist ?? []).map((c) => (c.id === chkId ? { ...c, done: !c.done } : c));
    setActionError('');
    try {
      await upsertTodo(companyId, {
        id: item.id,
        userId: item.userId,
        title: item.title,
        notes: item.notes ?? '',
        priority: item.priority,
        dueDate: item.dueDate ?? '',
        reminderAt: item.reminderAt ?? '',
        recurrence: item.recurrence,
        checklist: updated,
        isCompleted: item.isCompleted,
      });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDelete = async (id: string) => {
    setActionError('');
    try {
      await deleteTodo(companyId, id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const filtered = todos
    .filter((td) => (filter === 'active' ? !td.isCompleted : filter === 'done' ? td.isCompleted : true))
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));

  const prioText = (p: TodoPriority) =>
    p === 'high' ? t(lang, 'prioHigh') : p === 'medium' ? t(lang, 'prioMedium') : t(lang, 'prioLow');
  const recText = (r: TodoRecurrence) =>
    r === 'daily'
      ? lang === 'bn' ? 'প্রতিদিন' : 'Daily'
      : r === 'weekly'
        ? lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'
        : r === 'monthly'
          ? lang === 'bn' ? 'মাসিক' : 'Monthly'
          : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg self-start">
          {(['active', 'done', 'all'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === k
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {k === 'active'
                ? lang === 'bn' ? 'বাকি' : 'Active'
                : k === 'done'
                  ? lang === 'bn' ? 'সম্পন্ন' : 'Completed'
                  : t(lang, 'all')}
            </button>
          ))}
        </div>

        <button type="button" onClick={openNew} className={btnPrimaryCls}>
          <Plus className="w-4 h-4" />
          {lang === 'bn' ? 'নতুন টু-ডু' : 'New To-Do'}
        </button>
      </div>

      {actionError && !modalOpen && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="underline shrink-0 cursor-pointer">
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title={lang === 'bn' ? 'কোনো ব্যক্তিগত টু-ডু নেই' : 'No personal to-dos here'}
          description={
            lang === 'bn'
              ? 'চেকলিস্ট, রিমাইন্ডার ও প্রতিদিন/সাপ্তাহিক/মাসিক পুনরাবৃত্তিসহ নিজের কাজ গুছিয়ে রাখুন।'
              : 'Organize your personal work with checklists, reminders, and recurring schedules.'
          }
          actionLabel={lang === 'bn' ? 'প্রথম টু-ডু যোগ করুন' : 'Add First To-Do'}
          onAction={openNew}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((item) => {
            const overdue = isOverdue(item.dueDate, item.isCompleted);
            return (
              <div key={item.id} className="p-4 lg:p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleComplete(item)}
                      className="mt-0.5 text-slate-400 hover:text-orange-600 dark:hover:text-orange-400 cursor-pointer shrink-0"
                      aria-label="Toggle complete"
                    >
                      {item.isCompleted ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-sm font-medium ${
                          item.isCompleted
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={item.priority === 'high' ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                          {prioText(item.priority)}
                        </span>
                        {item.dueDate && (
                          <>
                            <span>·</span>
                            <span className={`font-mono tabular-nums ${overdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}`}>
                              {item.dueDate}
                            </span>
                          </>
                        )}
                        {item.reminderAt && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              <Bell className="w-3 h-3" />
                              {item.reminderAt}
                            </span>
                          </>
                        )}
                        {item.recurrence !== 'none' && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                              <Repeat className="w-3 h-3" />
                              {recText(item.recurrence)}
                            </span>
                          </>
                        )}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-0.5">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={t(lang, 'edit')}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                      aria-label={t(lang, 'delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {item.checklist && item.checklist.length > 0 && (
                  <div className="pl-8 space-y-1.5">
                    {item.checklist.map((chk) => (
                      <button
                        key={chk.id}
                        type="button"
                        onClick={() => toggleChecklistRow(item, chk.id)}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 hover:text-orange-600 cursor-pointer"
                      >
                        {chk.done ? (
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className={chk.done ? 'line-through text-slate-400' : ''}>{chk.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? (lang === 'bn' ? 'টু-ডু সম্পাদনা' : 'Edit To-Do') : lang === 'bn' ? 'নতুন টু-ডু' : 'New To-Do'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'কাজের শিরোনাম' : 'Title'} *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
              required
              maxLength={200}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'নোট' : 'Notes'}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
              maxLength={2000}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'গুরুত্ব' : 'Priority'}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TodoPriority)}
                className={inputCls}
              >
                <option value="low">{t(lang, 'prioLow')}</option>
                <option value="medium">{t(lang, 'prioMedium')}</option>
                <option value="high">{t(lang, 'prioHigh')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'পুনরাবৃত্তি' : 'Recurrence'}</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TodoRecurrence)}
                className={inputCls}
              >
                <option value="none">{lang === 'bn' ? 'একবার' : 'None'}</option>
                <option value="daily">{lang === 'bn' ? 'প্রতিদিন' : 'Daily'}</option>
                <option value="weekly">{lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}</option>
                <option value="monthly">{lang === 'bn' ? 'মাসিক' : 'Monthly'}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'তারিখ' : 'Due Date'}</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'রিমাইন্ডার সময়' : 'Reminder Time'}</label>
              <input
                type="time"
                value={reminderAt}
                onChange={(e) => setReminderAt(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'bn' ? 'চেকলিস্ট' : 'Checklist'}</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={checkDraft}
                onChange={(e) => setCheckDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCheckItem();
                  }
                }}
                placeholder={lang === 'bn' ? 'ছোট ধাপ লিখুন...' : 'Add checklist item...'}
                className={inputCls}
              />
              <button type="button" onClick={addCheckItem} className={btnSecondaryCls}>
                {t(lang, 'add')}
              </button>
            </div>
            <div className="space-y-1">
              {checklist.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800">
                  <span>{c.text}</span>
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.filter((x) => x.id !== c.id))}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>
              {t(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
