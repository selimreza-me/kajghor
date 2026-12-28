import React from 'react';
import {
  Plus,
  LayoutGrid,
  List as ListIcon,
  Calendar as CalendarIcon,
  MessageSquare,
  History,
  Link as LinkIcon,
  Trash2,
  Send,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { safeId, safeHttpUrl } from '../lib/supabase';
import {
  addTaskComment,
  createNotification,
  deleteTask,
  deleteTaskComment,
  fetchTaskActivities,
  fetchTaskComments,
  logTaskActivity,
  updateTaskStatus,
  upsertTask,
} from '../lib/store';
import { formatTimestamp, getCalendarDays, getDhakaDateStr, isOverdue } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { Avatar, EmptyState, Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  Department,
  DirectoryMember,
  LangCode,
  TaskActivity,
  TaskComment,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserProfile,
} from '../types';

const STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

export function TasksView({
  lang,
  companyId,
  profile,
  directory,
  departments,
  tasks,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  directory: DirectoryMember[];
  departments: Department[];
  tasks: TaskItem[];
  onRefresh: () => Promise<void>;
}) {
  const [viewMode, setViewMode] = React.useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [search, setSearch] = React.useState('');
  const [prioFilter, setPrioFilter] = React.useState<'all' | TaskPriority>('all');
  const [dragTaskId, setDragTaskId] = React.useState<string | null>(null);

  const [calMonth, setCalMonth] = React.useState(() => {
    const d = getDhakaDateStr();
    return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 };
  });

  // Create / Edit modal
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TaskItem | null>(null);
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [deadline, setDeadline] = React.useState(getDhakaDateStr());
  const [priority, setPriority] = React.useState<TaskPriority>('medium');
  const [status, setStatus] = React.useState<TaskStatus>('todo');
  const [departmentId, setDepartmentId] = React.useState('');
  const [assigneeIds, setAssigneeIds] = React.useState<string[]>([]);
  const [linksText, setLinksText] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // Detail modal
  const [selectedTask, setSelectedTask] = React.useState<TaskItem | null>(null);
  const [comments, setComments] = React.useState<TaskComment[]>([]);
  const [activities, setActivities] = React.useState<TaskActivity[]>([]);
  const [commentBody, setCommentBody] = React.useState('');
  const [detailTab, setDetailTab] = React.useState<'comments' | 'history'>('comments');
  const [sendingComment, setSendingComment] = React.useState(false);
  const [actionError, setActionError] = React.useState('');

  const statusLabel = (s: TaskStatus) =>
    s === 'todo'
      ? t(lang, 'statusTodo')
      : s === 'in_progress'
        ? t(lang, 'statusInProgress')
        : s === 'review'
          ? t(lang, 'statusReview')
          : t(lang, 'statusDone');

  const prioLabel = (p: TaskPriority) =>
    p === 'urgent'
      ? t(lang, 'prioUrgent')
      : p === 'high'
        ? t(lang, 'prioHigh')
        : p === 'medium'
          ? t(lang, 'prioMedium')
          : t(lang, 'prioLow');

  const prioColor = (p: TaskPriority) =>
    p === 'urgent' || p === 'high'
      ? 'text-red-600 dark:text-red-400'
      : p === 'medium'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';

  const memberByUid = (uid: string) => directory.find((m) => m.uid === uid);

  const filtered = tasks.filter((tk) => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || tk.title.toLowerCase().includes(q) || (tk.description ?? '').toLowerCase().includes(q);
    const matchPrio = prioFilter === 'all' || tk.priority === prioFilter;
    return matchSearch && matchPrio;
  });

  const openNew = () => {
    setActionError('');
    setEditing(null);
    setTitle('');
    setDescription('');
    setDeadline(getDhakaDateStr());
    setPriority('medium');
    setStatus('todo');
    setDepartmentId(profile.departmentId ?? '');
    setAssigneeIds([profile.uid]);
    setLinksText('');
    setEditorOpen(true);
  };

  const openEdit = (tk: TaskItem) => {
    setActionError('');
    setEditing(tk);
    setTitle(tk.title);
    setDescription(tk.description ?? '');
    setDeadline(tk.deadline ?? '');
    setPriority(tk.priority);
    setStatus(tk.status);
    setDepartmentId(tk.departmentId ?? '');
    setAssigneeIds(tk.assigneeIds ?? []);
    setLinksText((tk.links ?? []).join('\n'));
    setEditorOpen(true);
  };

  const toggleAssignee = (uid: string) => {
    setAssigneeIds((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setActionError('');
    const links = linksText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^https?:\/\//i.test(l))
      .slice(0, 15);
    const finalAssignees = assigneeIds.length > 0 ? assigneeIds.slice(0, 25) : [profile.uid];
    const completedAt = status === 'done' ? editing?.completedAt || new Date().toISOString() : '';

    try {
      const id = editing ? editing.id : safeId('task');
      await upsertTask(companyId, {
        id,
        title: title.trim().slice(0, 200),
        description: description.trim().slice(0, 4000),
        status,
        priority,
        deadline,
        departmentId,
        assigneeIds: finalAssignees,
        links,
        attachments: editing ? editing.attachments ?? [] : [],
        createdBy: editing ? editing.createdBy : profile.uid,
        completedAt,
      });
      if (editing) {
        await logTaskActivity(companyId, editing.id, 'updated', `Task updated · ${statusLabel(status)}`, profile.uid, profile.fullName);
      } else {
        await logTaskActivity(companyId, id, 'created', `Task created and assigned (${finalAssignees.length})`, profile.uid, profile.fullName);
        for (const uid of finalAssignees) {
          if (uid !== profile.uid) {
            await createNotification(companyId, {
              userId: uid,
              type: 'task',
              title: lang === 'bn' ? 'নতুন টাস্ক অ্যাসাইন হয়েছে' : 'New Task Assigned',
              message: `${profile.fullName}: ${title.trim()}`,
              linkView: 'tasks',
              emailQueued: true,
            });
          }
        }
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const canFullEdit = (tk: TaskItem) =>
    profile.role === 'admin' || profile.role === 'manager' || tk.createdBy === profile.uid;

  const moveStatus = async (tk: TaskItem, nextStatus: TaskStatus) => {
    if (tk.status === nextStatus) return;
    const completedAt = nextStatus === 'done' ? new Date().toISOString() : '';
    try {
      setActionError('');
      await updateTaskStatus(companyId, tk.id, nextStatus, completedAt);
      await logTaskActivity(
        companyId,
        tk.id,
        'status_changed',
        `${statusLabel(tk.status)} -> ${statusLabel(nextStatus)}`,
        profile.uid,
        profile.fullName,
      );
      if (selectedTask?.id === tk.id) {
        setSelectedTask({ ...tk, status: nextStatus, completedAt });
        setActivities(await fetchTaskActivities(companyId, tk.id));
      }
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const openDetails = async (tk: TaskItem) => {
    setActionError('');
    setSelectedTask(tk);
    setDetailTab('comments');
    setCommentBody('');
    try {
      const [cmts, acts] = await Promise.all([
        fetchTaskComments(companyId, tk.id),
        fetchTaskActivities(companyId, tk.id),
      ]);
      setComments(cmts);
      setActivities(acts);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const insertMention = (name: string) => {
    const token = `@${name.split(/\s+/)[0]} `;
    setCommentBody((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${token}`);
  };

  const sendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !commentBody.trim()) return;
    setSendingComment(true);
    const body = commentBody.trim().slice(0, 2000);
    const mentions = directory
      .filter((m) => body.toLowerCase().includes(`@${m.fullName.split(/\s+/)[0].toLowerCase()}`))
      .map((m) => m.uid)
      .slice(0, 20);
    try {
      await addTaskComment(companyId, selectedTask.id, {
        body,
        authorUid: profile.uid,
        authorName: profile.fullName,
        mentions,
      });
      await logTaskActivity(companyId, selectedTask.id, 'comment', body.slice(0, 120), profile.uid, profile.fullName);
      for (const uid of mentions) {
        if (uid !== profile.uid) {
          await createNotification(companyId, {
            userId: uid,
            type: 'mention',
            title: lang === 'bn' ? 'কমেন্টে আপনাকে মেনশন করা হয়েছে' : 'You were mentioned in a task',
            message: `${profile.fullName}: ${body.slice(0, 100)}`,
            linkView: 'tasks',
            emailQueued: true,
          });
        }
      }
      setCommentBody('');
      const [cmts, acts] = await Promise.all([
        fetchTaskComments(companyId, selectedTask.id),
        fetchTaskActivities(companyId, selectedTask.id),
      ]);
      setComments(cmts);
      setActivities(acts);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!selectedTask) return;
    setActionError('');
    try {
      await deleteTaskComment(companyId, selectedTask.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDelete = async (tk: TaskItem) => {
    setActionError('');
    try {
      await deleteTask(companyId, tk.id);
      if (selectedTask?.id === tk.id) setSelectedTask(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const calCells = getCalendarDays(calMonth.y, calMonth.m);
  const calTitle = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(calMonth.y, calMonth.m, 15)));

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {([
              { id: 'kanban', icon: LayoutGrid, label: 'Kanban' },
              { id: 'list', icon: ListIcon, label: lang === 'bn' ? 'লিস্ট' : 'List' },
              { id: 'calendar', icon: CalendarIcon, label: lang === 'bn' ? 'ক্যালেন্ডার' : 'Calendar' },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'search')}
            className={`${inputCls} w-44 sm:w-56`}
          />
          <select
            value={prioFilter}
            onChange={(e) => setPrioFilter(e.target.value as 'all' | TaskPriority)}
            className={`${inputCls} w-32`}
          >
            <option value="all">{t(lang, 'all')}</option>
            <option value="urgent">{t(lang, 'prioUrgent')}</option>
            <option value="high">{t(lang, 'prioHigh')}</option>
            <option value="medium">{t(lang, 'prioMedium')}</option>
            <option value="low">{t(lang, 'prioLow')}</option>
          </select>
        </div>

        <button type="button" onClick={openNew} className={btnPrimaryCls}>
          <Plus className="w-4 h-4" />
          {lang === 'bn' ? 'নতুন টাস্ক' : 'New Task'}
        </button>
      </div>

      {actionError && !editorOpen && !selectedTask && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="underline shrink-0 cursor-pointer">
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Kanban */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUSES.map((colStatus) => {
            const colTasks = filtered.filter((tk) => tk.status === colStatus);
            return (
              <div
                key={colStatus}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!dragTaskId) return;
                  const tk = tasks.find((x) => x.id === dragTaskId);
                  setDragTaskId(null);
                  if (tk) void moveStatus(tk, colStatus);
                }}
                className="bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {statusLabel(colStatus)}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((tk) => {
                    const overdue = isOverdue(tk.deadline, tk.status === 'done');
                    return (
                      <div
                        key={tk.id}
                        draggable
                        onDragStart={() => setDragTaskId(tk.id)}
                        onClick={() => openDetails(tk)}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-orange-400 dark:hover:border-orange-600 rounded-lg p-3.5 space-y-2.5 cursor-pointer transition-colors"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {tk.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          <span className={prioColor(tk.priority)}>{prioLabel(tk.priority)}</span>
                          {tk.deadline && (
                            <>
                              {' '}·{' '}
                              <span className={`font-mono tabular-nums ${overdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}`}>
                                {tk.deadline}
                              </span>
                            </>
                          )}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex -space-x-1.5">
                            {tk.assigneeIds.slice(0, 3).map((uid) => {
                              const m = memberByUid(uid);
                              return (
                                <Avatar
                                  key={uid}
                                  src={m?.avatarUrl}
                                  name={m?.fullName || 'User'}
                                  size="xs"
                                />
                              );
                            })}
                          </div>
                          {tk.links && tk.links.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <LinkIcon className="w-3 h-3" />
                              {tk.links.length}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-8">
                      {lang === 'bn' ? 'এখানে টাস্ক ড্রপ করুন' : 'Drop task here'}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List */}
      {viewMode === 'list' && (
        filtered.length === 0 ? (
          <EmptyState
            title={t(lang, 'noData')}
            actionLabel={lang === 'bn' ? 'নতুন টাস্ক' : 'New Task'}
            onAction={openNew}
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">{lang === 'bn' ? 'টাস্ক' : 'Task'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'গুরুত্ব' : 'Priority'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ডেডলাইন' : 'Deadline'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'দায়িত্বপ্রাপ্ত' : 'Assignees'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tk) => (
                  <tr
                    key={tk.id}
                    onClick={() => openDetails(tk)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {tk.title}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {statusLabel(tk.status)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${prioColor(tk.priority)}`}>
                      {prioLabel(tk.priority)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-mono tabular-nums whitespace-nowrap ${isOverdue(tk.deadline, tk.status === 'done') ? 'text-red-600 dark:text-red-400 font-medium' : 'text-slate-600 dark:text-slate-400'}`}>
                      {tk.deadline || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex -space-x-1.5">
                        {tk.assigneeIds.slice(0, 4).map((uid) => {
                          const m = memberByUid(uid);
                          return <Avatar key={uid} src={m?.avatarUrl} name={m?.fullName || 'U'} size="xs" />;
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Calendar */}
      {viewMode === 'calendar' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{calTitle}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCalMonth((prev) => (prev.m === 0 ? { y: prev.y - 1, m: 11 } : { y: prev.y, m: prev.m - 1 }))
                }
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalMonth((prev) => (prev.m === 11 ? { y: prev.y + 1, m: 0 } : { y: prev.y, m: prev.m + 1 }))
                }
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-800 rounded-lg overflow-hidden">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="bg-slate-50 dark:bg-slate-900 py-2 text-center text-xs font-medium text-slate-500">
                {d}
              </div>
            ))}
            {calCells.map((cell) => {
              const dayTasks = filtered.filter((tk) => tk.deadline === cell.dateStr);
              return (
                <div
                  key={cell.dateStr}
                  className={`min-h-[88px] p-1.5 bg-white dark:bg-slate-950 ${
                    cell.inMonth ? '' : 'opacity-45'
                  }`}
                >
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 mb-1">
                    {cell.day}
                  </p>
                  <div className="space-y-1">
                    {dayTasks.map((tk) => (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => openDetails(tk)}
                        className="w-full text-left text-[11px] px-1.5 py-1 rounded bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 truncate hover:bg-orange-100 cursor-pointer"
                      >
                        {tk.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Task Editor Modal */}
      <Modal
        open={editorOpen}
        title={editing ? (lang === 'bn' ? 'টাস্ক সম্পাদনা' : 'Edit Task') : lang === 'bn' ? 'নতুন টাস্ক দিন' : 'Assign New Task'}
        onClose={() => setEditorOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'টাস্কের শিরোনাম' : 'Title'} *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} required maxLength={200} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'bn' ? 'বিবরণ' : 'Description'}</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} maxLength={4000} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ডেডলাইন' : 'Deadline'}</label>
              <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'গুরুত্ব' : 'Priority'}</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className={inputCls}>
                <option value="low">{t(lang, 'prioLow')}</option>
                <option value="medium">{t(lang, 'prioMedium')}</option>
                <option value="high">{t(lang, 'prioHigh')}</option>
                <option value="urgent">{t(lang, 'prioUrgent')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className={inputCls}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{statusLabel(s)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>{lang === 'bn' ? 'ডিপার্টমেন্ট' : 'Department'}</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={inputCls}>
              <option value="">{t(lang, 'none')}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{lang === 'bn' ? d.nameBn : d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{lang === 'bn' ? 'কর্মী নির্বাচন (একাধিক দেওয়া যাবে)' : 'Assignees'}</label>
            <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
              {directory.filter((m) => m.isActive).map((m) => {
                const checked = assigneeIds.includes(m.uid);
                return (
                  <label key={m.uid} className="flex items-center gap-3 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAssignee(m.uid)}
                      className="rounded border-slate-300 text-orange-600"
                    />
                    <Avatar src={m.avatarUrl} name={m.fullName} size="xs" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{m.fullName}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className={labelCls}>{lang === 'bn' ? 'প্রয়োজনীয় লিংক (প্রতি লাইনে একটি https:// লিংক)' : 'Reference Links (one per line)'}</label>
            <textarea rows={2} value={linksText} onChange={(e) => setLinksText(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => setEditorOpen(false)} className={btnSecondaryCls}>
              {t(lang, 'cancel')}
            </button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>
              {t(lang, 'save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Task Detail Modal */}
      <Modal
        open={Boolean(selectedTask)}
        title={selectedTask?.title || ''}
        onClose={() => setSelectedTask(null)}
        maxWidth="max-w-2xl"
      >
        {selectedTask && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className={prioColor(selectedTask.priority)}>{prioLabel(selectedTask.priority)}</span>
                {selectedTask.deadline && (
                  <>
                    {' '}· <span className="font-mono tabular-nums">{selectedTask.deadline}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedTask.status}
                  onChange={(e) => moveStatus(selectedTask, e.target.value as TaskStatus)}
                  className={`${inputCls} !w-36 !py-1.5 text-xs`}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{statusLabel(s)}</option>
                  ))}
                </select>
                {canFullEdit(selectedTask) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const tk = selectedTask;
                        setSelectedTask(null);
                        openEdit(tk);
                      }}
                      className={btnSecondaryCls + ' !py-1.5 !px-3 !text-xs'}
                    >
                      {t(lang, 'edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedTask)}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      aria-label={t(lang, 'delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {selectedTask.description && (
              <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {selectedTask.description}
              </p>
            )}

            {selectedTask.links && selectedTask.links.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">{lang === 'bn' ? 'সংযুক্ত লিংক' : 'Links'}</p>
                {selectedTask.links.map((url) => (
                  <a
                    key={url}
                    href={safeHttpUrl(url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-orange-600 dark:text-orange-400 hover:underline break-all"
                  >
                    <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                    {url}
                  </a>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDetailTab('comments')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  detailTab === 'comments'
                    ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                    : 'border-transparent text-slate-500'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'কমেন্ট' : 'Comments'} ({comments.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  detailTab === 'history'
                    ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                    : 'border-transparent text-slate-500'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'কার্যক্রমের ইতিহাস' : 'Activity History'} ({activities.length})
              </button>
            </div>

            {actionError && (
              <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
            )}

            {detailTab === 'comments' ? (
              <div className="space-y-4">
                <div className="space-y-2.5 max-h-56 overflow-y-auto">
                  {comments.map((c) => {
                    const canDeleteComment = profile.role === 'admin' || c.authorUid === profile.uid;
                    return (
                      <div key={c.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs text-slate-500">
                            <strong className="text-slate-800 dark:text-slate-200">{c.authorName}</strong> ·{' '}
                            {formatTimestamp(c.createdAt, lang)}
                          </p>
                          {canDeleteComment && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteComment(c.id)}
                              className="p-1 -m-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                              aria-label={t(lang, 'delete')}
                              title={t(lang, 'delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{c.body}</p>
                      </div>
                    );
                  })}
                  {comments.length === 0 && (
                    <p className="text-xs text-slate-500 text-center py-4">
                      {lang === 'bn' ? 'এখনো কোনো কমেন্ট নেই।' : 'No comments yet.'}
                    </p>
                  )}
                </div>

                <form onSubmit={sendComment} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span>{lang === 'bn' ? 'মেনশন:' : 'Mention:'}</span>
                    {directory.slice(0, 6).map((m) => (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={() => insertMention(m.fullName)}
                        className="text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        @{m.fullName.split(/\s+/)[0]}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder={lang === 'bn' ? 'কমেন্ট লিখুন (@নাম)...' : 'Write a comment (@name)...'}
                      className={inputCls}
                      maxLength={2000}
                    />
                    <button type="submit" disabled={sendingComment} className={btnPrimaryCls}>
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {activities.map((a) => (
                  <div key={a.id} className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-200">{a.actorName}</span>{' '}
                      <span className="text-slate-600 dark:text-slate-400">{a.details}</span>
                    </div>
                    <span className="text-slate-400 font-mono tabular-nums shrink-0">
                      {formatTimestamp(a.createdAt, lang)}
                    </span>
                  </div>
                ))}
                {activities.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-4">{t(lang, 'noData')}</p>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
