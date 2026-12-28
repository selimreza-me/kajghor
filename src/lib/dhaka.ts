import type { AttendanceStatus, CompanySettings, LangCode, TodoRecurrence } from '../types';

export const DHAKA_TZ = 'Asia/Dhaka';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'KajGhor Workspace',
  workStartTime: '09:30',
  workEndTime: '18:00',
  lateGraceMinutes: 15,
  halfDayHours: 4.5,
  weeklyOffDays: [5, 6],
  timezone: DHAKA_TZ,
  requireLocationNote: false,
  emailNotificationsEnabled: true,
};

export function getDhakaDateStr(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getDhakaTimeStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: DHAKA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDhakaDateTime(iso?: string | null, lang: LangCode = 'bn'): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: DHAKA_TZ,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDhakaTimeOnly(iso?: string | null, lang: LangCode = 'bn'): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    timeZone: DHAKA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatShortDate(dateStr?: string | null, lang: LangCode = 'bn'): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: DHAKA_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatMonthLabel(yearMonth: string, lang: LangCode = 'bn'): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  const dt = new Date(Date.UTC(y, m - 1, 15, 6, 0, 0));
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    timeZone: DHAKA_TZ,
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function getMinutesFromHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function evaluateCheckInStatus(checkInDate: Date, settings: CompanySettings): AttendanceStatus {
  const checkInMin = getMinutesFromHHMM(getDhakaTimeStr(checkInDate));
  const startMin = getMinutesFromHHMM(settings.workStartTime || '09:30');
  const grace = Number(settings.lateGraceMinutes ?? 15);
  return checkInMin > startMin + grace ? 'late' : 'present';
}

export function evaluateCheckOutStatus(
  workMinutes: number,
  currentStatus: AttendanceStatus,
  settings: CompanySettings,
): AttendanceStatus {
  const halfDayMinutes = Math.round(Number(settings.halfDayHours || 4.5) * 60);
  if (workMinutes > 0 && workMinutes < halfDayMinutes) {
    return 'half_day';
  }
  return currentStatus === 'late' ? 'late' : 'present';
}

export function formatDurationMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '0h 00m';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function countDaysInclusive(startDate: string, endDate: string): number {
  const s = new Date(`${startDate}T00:00:00Z`);
  const e = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 1;
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function isOverdue(deadline?: string, isDone = false): boolean {
  if (!deadline || isDone) return false;
  return deadline < getDhakaDateStr();
}

export function nextRecurringDate(dateStr: string | undefined, recurrence: TodoRecurrence): string {
  const base = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T06:00:00Z`) : new Date();
  if (recurrence === 'daily') base.setUTCDate(base.getUTCDate() + 1);
  else if (recurrence === 'weekly') base.setUTCDate(base.getUTCDate() + 7);
  else if (recurrence === 'monthly') base.setUTCMonth(base.getUTCMonth() + 1);
  return getDhakaDateStr(base);
}

export function formatTimestamp(ts: unknown, lang: LangCode = 'bn'): string {
  if (!ts) return '-';
  if (typeof ts === 'string') return formatDhakaDateTime(ts, lang);
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return formatDhakaDateTime((ts as { toDate: () => Date }).toDate().toISOString(), lang);
  }
  return '-';
}

export function getCalendarDays(year: number, monthIndex0: number): { dateStr: string; day: number; inMonth: boolean }[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const startDow = firstDay.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const cells: { dateStr: string; day: number; inMonth: boolean }[] = [];

  for (let i = startDow - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(year, monthIndex0, -i));
    cells.push({
      dateStr: dt.toISOString().slice(0, 10),
      day: dt.getUTCDate(),
      inMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dt = new Date(Date.UTC(year, monthIndex0, d));
    cells.push({
      dateStr: dt.toISOString().slice(0, 10),
      day: d,
      inMonth: true,
    });
  }
  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - startDow - daysInMonth + 1;
    const dt = new Date(Date.UTC(year, monthIndex0 + 1, nextIdx));
    cells.push({
      dateStr: dt.toISOString().slice(0, 10),
      day: dt.getUTCDate(),
      inMonth: false,
    });
  }
  return cells;
}

export function getWeekDays(anchorDateStr: string): { dateStr: string; day: number; labelEn: string; labelBn: string }[] {
  const base = new Date(`${anchorDateStr}T06:00:00Z`);
  const dow = base.getUTCDay();
  const labelsEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const labelsBn = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
  const out = [];
  for (let i = 0; i < 7; i += 1) {
    const dt = new Date(base);
    dt.setUTCDate(base.getUTCDate() - dow + i);
    out.push({
      dateStr: dt.toISOString().slice(0, 10),
      day: dt.getUTCDate(),
      labelEn: labelsEn[i],
      labelBn: labelsBn[i],
    });
  }
  return out;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function slugifyCompany(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export const OWNER_ROUTE_SLUG = 'owner';

const RESERVED_PATH_SEGMENTS = new Set([
  'assets',
  'src',
  'api',
  'share',
  'public',
  'index',
  'owner',
  'admin',
  'superadmin',
  'login',
  'logout',
  'signup',
  'settings',
  'dashboard',
]);

export function isReservedCompanySlug(slug: string): boolean {
  return RESERVED_PATH_SEGMENTS.has(slugifyCompany(slug));
}

export function isOwnerRouteLocation(loc: Location = window.location): boolean {
  const path = loc.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  return path === OWNER_ROUTE_SLUG;
}

export function buildCompanyUrl(slug: string): string {
  const clean = slugifyCompany(slug);
  return clean ? `${window.location.origin}/${clean}` : window.location.origin;
}

export function readCompanySlugFromLocation(loc: Location = window.location): {
  slug: string | null;
  fromLegacyQuery: boolean;
} {
  const params = new URLSearchParams(loc.search);
  const legacy = params.get('company');
  if (legacy) {
    const clean = slugifyCompany(legacy);
    return {
      slug: clean.length >= 2 && !RESERVED_PATH_SEGMENTS.has(clean) ? clean : null,
      fromLegacyQuery: true,
    };
  }
  const path = loc.pathname.replace(/^\/+|\/+$/g, '');
  if (!path || path.includes('/') || path.includes('.')) {
    return { slug: null, fromLegacyQuery: false };
  }
  const clean = slugifyCompany(decodeURIComponent(path));
  if (clean.length < 2 || RESERVED_PATH_SEGMENTS.has(clean)) {
    return { slug: null, fromLegacyQuery: false };
  }
  return { slug: clean, fromLegacyQuery: false };
}

export function replaceCompanyUrl(slug: string | null): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('company');
  const clean = slug ? slugifyCompany(slug) : '';
  url.pathname = clean && !RESERVED_PATH_SEGMENTS.has(clean) ? `/${clean}` : '/';
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, '', next);
}

export function replaceOwnerUrl(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('company');
  url.searchParams.delete('share');
  url.pathname = `/${OWNER_ROUTE_SLUG}`;
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, '', next);
}
