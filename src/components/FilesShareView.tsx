import React from 'react';
import {
  Plus,
  Folder,
  FileText,
  Link as LinkIcon,
  StickyNote,
  Share2,
  Trash2,
  ExternalLink,
  Download,
  Copy,
  Check,
} from 'lucide-react';
import {
  safeId,
  randomToken,
  hashSharePassword,
  safeHttpUrl,
} from '../lib/supabase';
import {
  createSharedFolder,
  createSharedItem,
  deleteSharedFolder,
  deleteSharedItem,
  revokePublicShare,
  upsertPublicShare,
} from '../lib/store';
import { formatFileSize } from '../lib/dhaka';
import { t } from '../lib/i18n';
import { EmptyState, Modal, btnPrimaryCls, btnSecondaryCls, inputCls, labelCls } from './ui';
import type {
  Department,
  DirectoryMember,
  LangCode,
  ShareItemType,
  ShareVisibility,
  SharedFolder,
  SharedItem,
  UserProfile,
} from '../types';

const MAX_FILE_BYTES = 240 * 1024;

export function FilesShareView({
  lang,
  companyId,
  profile,
  directory,
  departments,
  folders,
  items,
  onRefresh,
}: {
  lang: LangCode;
  companyId: string;
  profile: UserProfile;
  directory: DirectoryMember[];
  departments: Department[];
  folders: SharedFolder[];
  items: SharedItem[];
  onRefresh: () => Promise<void>;
}) {
  const [selectedFolder, setSelectedFolder] = React.useState<string>('all');
  const [search, setSearch] = React.useState('');
  const [folderName, setFolderName] = React.useState('');

  // Create item modal
  const [open, setOpen] = React.useState(false);
  const [itemType, setItemType] = React.useState<ShareItemType>('link');
  const [title, setTitle] = React.useState('');
  const [urlOrContent, setUrlOrContent] = React.useState('');
  const [folderId, setFolderId] = React.useState('');
  const [tagsText, setTagsText] = React.useState('');
  const [visibility, setVisibility] = React.useState<ShareVisibility>('all');
  const [departmentId, setDepartmentId] = React.useState(profile.departmentId ?? '');
  const [allowedUserIds, setAllowedUserIds] = React.useState<string[]>([]);
  const [fileMeta, setFileMeta] = React.useState<{ name: string; mime: string; size: number; dataUrl: string } | null>(null);
  const [fileError, setFileError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // External Share link modal
  const [shareTarget, setShareTarget] = React.useState<SharedItem | null>(null);
  const [sharePw, setSharePw] = React.useState('');
  const [shareExpiry, setShareExpiry] = React.useState('');
  const [generatedUrl, setGeneratedUrl] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [actionError, setActionError] = React.useState('');

  const createFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    setActionError('');
    try {
      await createSharedFolder(companyId, folderName, profile.uid);
      setFolderName('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const removeFolder = async (f: SharedFolder) => {
    setActionError('');
    try {
      await deleteSharedFolder(companyId, f.id);
      if (selectedFolder === f.id) setSelectedFolder('all');
      if (folderId === f.id) setFolderId('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError(
        lang === 'bn'
          ? 'ফাইল সাইজ সর্বোচ্চ ২৪০ KB হতে পারবে (বড় ফাইলের জন্য Link শেয়ার ব্যবহার করুন)।'
          : 'Max direct file size is 240 KB (use Link sharing for larger files).',
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileMeta({
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
      });
      if (!title) setTitle(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (itemType === 'file' && !fileMeta) {
      setFileError(lang === 'bn' ? 'একটি ফাইল নির্বাচন করুন।' : 'Please choose a file.');
      return;
    }
    setSaving(true);
    const tags = tagsText
      .split(',')
      .map((tg) => tg.trim())
      .filter(Boolean)
      .slice(0, 10);

    try {
      const id = safeId('shr');
      await createSharedItem(companyId, {
        id,
        folderId: folderId || '',
        title: title.trim().slice(0, 200),
        itemType,
        urlOrContent: itemType === 'file' ? '' : urlOrContent.trim().slice(0, 5000),
        fileName: fileMeta?.name ?? '',
        fileMime: fileMeta?.mime ?? '',
        fileSize: fileMeta?.size ?? 0,
        fileDataUrl: fileMeta?.dataUrl ?? '',
        tags,
        visibility,
        departmentId: visibility === 'department' ? departmentId : '',
        allowedUserIds: visibility === 'users' ? allowedUserIds.slice(0, 30) : [],
        publicToken: '',
        createdBy: profile.uid,
        createdByName: profile.fullName,
      });
      setOpen(false);
      setTitle('');
      setUrlOrContent('');
      setTagsText('');
      setFileMeta(null);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const openShareDialog = (it: SharedItem) => {
    setShareTarget(it);
    setSharePw('');
    setShareExpiry('');
    setCopied(false);
    setActionError('');
    setGeneratedUrl(it.publicToken ? `${window.location.origin}/?share=${it.publicToken}` : '');
  };

  const createPublicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTarget) return;
    setActionError('');
    const token = shareTarget.publicToken || randomToken(28);
    const salt = sharePw.trim() ? randomToken(16) : '';
    const passwordHash = sharePw.trim() ? await hashSharePassword(sharePw.trim(), salt) : '';
    const expiresAt = shareExpiry ? new Date(`${shareExpiry}T23:59:59+06:00`).toISOString() : '';

    try {
      await upsertPublicShare(companyId, {
        id: token,
        companyId,
        itemId: shareTarget.id,
        title: shareTarget.title,
        itemType: shareTarget.itemType,
        urlOrContent: shareTarget.urlOrContent ?? '',
        fileName: shareTarget.fileName ?? '',
        fileMime: shareTarget.fileMime ?? '',
        fileDataUrl: shareTarget.fileDataUrl ?? '',
        passwordHash,
        salt,
        expiresAt,
        isActive: true,
        createdBy: profile.uid,
      });
      const url = `${window.location.origin}/?share=${token}`;
      setShareTarget({ ...shareTarget, publicToken: token });
      setGeneratedUrl(url);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRevokePublicLink = async () => {
    if (!shareTarget?.publicToken) return;
    setActionError('');
    try {
      await revokePublicShare(companyId, shareTarget.id, shareTarget.publicToken);
      setShareTarget({ ...shareTarget, publicToken: '' });
      setGeneratedUrl('');
      setCopied(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const copyLink = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async (it: SharedItem) => {
    setActionError('');
    try {
      await deleteSharedItem(companyId, it.id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const filtered = items.filter((it) => {
    const matchFolder = selectedFolder === 'all' || (it.folderId || '') === selectedFolder;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      it.title.toLowerCase().includes(q) ||
      (it.tags ?? []).some((tg) => tg.toLowerCase().includes(q)) ||
      (it.urlOrContent ?? '').toLowerCase().includes(q);
    return matchFolder && matchSearch;
  });

  const itemIcon = (tp: ShareItemType) =>
    tp === 'link' ? LinkIcon : tp === 'note' ? StickyNote : FileText;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Folders panel */}
      <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setSelectedFolder('all')}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              selectedFolder === 'all'
                ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Folder className="w-4 h-4" />
            {lang === 'bn' ? 'সব আইটেম' : 'All Items'}
          </button>
          {folders.map((f) => (
            <div key={f.id} className="flex items-center gap-1 group">
              <button
                type="button"
                onClick={() => setSelectedFolder(f.id)}
                className={`flex-1 min-w-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                  selectedFolder === f.id
                    ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Folder className="w-4 h-4 shrink-0" />
                <span className="truncate">{f.name}</span>
              </button>
              {(profile.role === 'admin' || f.createdBy === profile.uid) && (
                <button
                  type="button"
                  onClick={() => void removeFolder(f)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                  title={t(lang, 'delete')}
                  aria-label={t(lang, 'delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={createFolder} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder={lang === 'bn' ? 'নতুন ফোল্ডার...' : 'New folder...'}
            className={inputCls}
            maxLength={100}
          />
          <button type="submit" className={btnSecondaryCls + ' w-full'}>
            <Plus className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'ফোল্ডার তৈরি' : 'Create Folder'}
          </button>
        </form>
      </aside>

      {/* Main list */}
      <div className="lg:col-span-9 space-y-4">
        {actionError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {actionError}
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'নাম বা ট্যাগ দিয়ে খুঁজুন...' : 'Search title or tags...'}
            className={`${inputCls} sm:max-w-xs`}
          />
          <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            {lang === 'bn' ? 'শেয়ার করুন' : 'Share New'}
          </button>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={t(lang, 'noData')}
            description={
              lang === 'bn'
                ? 'টিমের সাথে লিংক, নোট বা ডকুমেন্ট শেয়ার করুন এবং বাইরের কারো জন্য পাসওয়ার্ডসহ লিংক তৈরি করুন।'
                : 'Share links, notes, or documents with your team or create expiring public links.'
            }
            actionLabel={lang === 'bn' ? 'প্রথম আইটেম যোগ করুন' : 'Share First Item'}
            onAction={() => setOpen(true)}
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((it) => {
              const Icon = itemIcon(it.itemType);
              return (
                <div key={it.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {it.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {it.createdByName} · {it.visibility}
                        {it.itemType === 'file' && it.fileSize ? ` · ${formatFileSize(it.fileSize)}` : ''}
                        {it.tags.length > 0 ? ` · #${it.tags.join(' #')}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {it.itemType === 'link' && it.urlOrContent && (
                      <a href={safeHttpUrl(it.urlOrContent)} target="_blank" rel="noopener noreferrer" className={btnSecondaryCls + ' !py-1.5 !px-2.5 !text-xs'}>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {it.itemType === 'file' && it.fileDataUrl && (
                      <a href={it.fileDataUrl} download={it.fileName || 'file'} className={btnSecondaryCls + ' !py-1.5 !px-2.5 !text-xs'}>
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button type="button" onClick={() => openShareDialog(it)} className={btnSecondaryCls + ' !py-1.5 !px-2.5 !text-xs'}>
                      <Share2 className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'লিংক' : 'Link'}
                    </button>
                    {(profile.role === 'admin' || it.createdBy === profile.uid) && (
                      <button type="button" onClick={() => handleDelete(it)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal open={open} title={lang === 'bn' ? 'নতুন লিংক, নোট বা ফাইল' : 'Share Link, Note, or File'} onClose={() => setOpen(false)}>
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['link', 'note', 'file'] as ShareItemType[]).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setItemType(tp)}
                className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  itemType === tp ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tp}
              </button>
            ))}
          </div>

          <div>
            <label className={labelCls}>{lang === 'bn' ? 'শিরোনাম' : 'Title'} *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} required maxLength={200} />
          </div>

          {itemType === 'link' && (
            <div>
              <label className={labelCls}>URL *</label>
              <input type="url" value={urlOrContent} onChange={(e) => setUrlOrContent(e.target.value)} placeholder="https://..." className={inputCls} required />
            </div>
          )}

          {itemType === 'note' && (
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'নোট লিখুন' : 'Note Content'} *</label>
              <textarea rows={4} value={urlOrContent} onChange={(e) => setUrlOrContent(e.target.value)} className={inputCls} required maxLength={5000} />
            </div>
          )}

          {itemType === 'file' && (
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ফাইল নির্বাচন করুন (সর্বোচ্চ ২৪০ KB)' : 'Select File (max 240 KB)'}</label>
              <input type="file" onChange={handleFilePick} className="text-xs text-slate-600 dark:text-slate-300" />
              {fileError && <p className="text-xs text-red-600 mt-1">{fileError}</p>}
              {fileMeta && <p className="text-xs text-emerald-600 mt-1">{fileMeta.name} ({formatFileSize(fileMeta.size)})</p>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ফোল্ডার' : 'Folder'}</label>
              <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className={inputCls}>
                <option value="">{t(lang, 'none')}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'bn' ? 'ট্যাগ (কমা দিয়ে)' : 'Tags (comma separated)'}</label>
              <input type="text" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="design, policy" className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>{lang === 'bn' ? 'কে দেখতে পারবে?' : 'Who can view?'}</label>
            <select value={visibility} onChange={(e) => setVisibility(e.target.value as ShareVisibility)} className={inputCls}>
              <option value="all">{lang === 'bn' ? 'সবাই' : 'Everyone'}</option>
              <option value="department">{lang === 'bn' ? 'নির্দিষ্ট টিম' : 'Specific Department'}</option>
              <option value="users">{lang === 'bn' ? 'নির্দিষ্ট ব্যক্তি' : 'Specific People'}</option>
            </select>
          </div>

          {visibility === 'department' && (
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={inputCls}>
              <option value="">{lang === 'bn' ? 'ডিপার্টমেন্ট নির্বাচন করুন' : 'Select department'}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{lang === 'bn' ? d.nameBn : d.name}</option>
              ))}
            </select>
          )}

          {visibility === 'users' && (
            <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
              {directory.map((m) => (
                <label key={m.uid} className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowedUserIds.includes(m.uid)}
                    onChange={() =>
                      setAllowedUserIds((prev) => (prev.includes(m.uid) ? prev.filter((x) => x !== m.uid) : [...prev, m.uid]))
                    }
                  />
                  <span>{m.fullName}</span>
                </label>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t(lang, 'cancel')}</button>
            <button type="submit" disabled={saving} className={btnPrimaryCls}>{t(lang, 'save')}</button>
          </div>
        </form>
      </Modal>

      {/* External Share Link Modal */}
      <Modal open={Boolean(shareTarget)} title={lang === 'bn' ? 'বাইরের শেয়ার লিংক তৈরি' : 'Create External Share Link'} onClose={() => setShareTarget(null)}>
        {shareTarget && (
          <form onSubmit={createPublicLink} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong>{shareTarget.title}</strong> — {lang === 'bn' ? 'ঐচ্ছিক পাসওয়ার্ড ও মেয়াদ নির্ধারণ করে নিরাপদ লিংক তৈরি করুন।' : 'Optionally set a password and expiration date.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'পাসওয়ার্ড (ঐচ্ছিক)' : 'Password (optional)'}</label>
                <input type="password" value={sharePw} onChange={(e) => setSharePw(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'bn' ? 'মেয়াদের শেষ তারিখ' : 'Expiry Date'}</label>
                <input type="date" value={shareExpiry} onChange={(e) => setShareExpiry(e.target.value)} className={inputCls} />
              </div>
            </div>
            <button type="submit" className={btnPrimaryCls}>
              {lang === 'bn' ? 'লিংক তৈরি / আপডেট করুন' : 'Generate Share Link'}
            </button>

            {generatedUrl && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-mono break-all text-slate-700 dark:text-slate-300">{generatedUrl}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={copyLink} className={btnSecondaryCls + ' !py-1.5 !text-xs'}>
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'লিংক কপি করুন' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRevokePublicLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'লিংক বন্ধ করুন' : 'Disable Link'}
                  </button>
                </div>
              </div>
            )}
            {actionError && <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}
          </form>
        )}
      </Modal>
    </div>
  );
}
