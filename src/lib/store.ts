import {
  supabase,
  OperationType,
  handleDbError,
  encodeEmailKey,
  safeId,
  type AppAuthUser,
} from './supabase';
import {
  DEFAULT_COMPANY_SETTINGS,
  getDhakaDateStr,
  slugifyCompany,
} from './dhaka';
import {
  GENERATED_ASSETS,
  type AppBranding,
  type AppNotification,
  type AttendanceRecord,
  type Company,
  type CompanySettings,
  type CompanySlugRecord,
  type ContentItem,
  type Department,
  type DirectoryMember,
  type EmployeeInvite,
  type Holiday,
  type JoinCompanyResult,
  type LeaveRequest,
  type Notice,
  type NotificationType,
  type PlatformCompanySummary,
  type PlatformOwnerSummary,
  type PublicShare,
  type SharedFolder,
  type SharedItem,
  type TaskActivity,
  type TaskComment,
  type TaskItem,
  type TodoChecklistItem,
  type TodoItem,
  type UserCompanyMembership,
  type UserProfile,
  type UserRole,
  type ViewId,
} from '../types';

export const PLATFORM_OWNER_EMAIL = 'selimreza.dev@gmail.com';

export function isPlatformOwnerEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === PLATFORM_OWNER_EMAIL;
}

type Row = Record<string, any>;

function mapMember(r: Row): UserProfile {
  return {
    uid: r.uid,
    email: r.email ?? '',
    phone: r.phone ?? '',
    fullName: r.full_name ?? '',
    avatarUrl: r.avatar_url ?? '',
    designation: r.designation ?? '',
    departmentId: r.department_id ?? '',
    role: (r.role as UserRole) ?? 'employee',
    joinDate: r.join_date ?? '',
    isActive: r.is_active !== false,
    annualLeaveQuota: Number(r.annual_leave_quota ?? 14),
    sickLeaveQuota: Number(r.sick_leave_quota ?? 10),
    casualLeaveQuota: Number(r.casual_leave_quota ?? 10),
    preferredLang: r.preferred_lang === 'en' ? 'en' : 'bn',
    preferredTheme: r.preferred_theme === 'dark' ? 'dark' : 'light',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapDirectory(r: Row): DirectoryMember {
  return {
    id: r.uid,
    uid: r.uid,
    fullName: r.full_name ?? '',
    avatarUrl: r.avatar_url ?? '',
    designation: r.designation ?? '',
    departmentId: r.department_id ?? '',
    role: (r.role as UserRole) ?? 'employee',
    joinDate: r.join_date ?? '',
    isActive: r.is_active !== false,
    updatedAt: r.updated_at,
  };
}

function mapInvite(r: Row): EmployeeInvite {
  return {
    id: r.email_key,
    email: r.email ?? '',
    fullName: r.full_name ?? '',
    phone: r.phone ?? '',
    designation: r.designation ?? '',
    departmentId: r.department_id ?? '',
    role: (r.role as UserRole) ?? 'employee',
    joinDate: r.join_date ?? '',
    isActive: r.is_active !== false,
    createdBy: r.created_by ?? '',
    createdAt: r.created_at,
  };
}

function mapDepartment(r: Row): Department {
  return {
    id: r.id,
    name: r.name ?? '',
    nameBn: r.name_bn ?? '',
    managerUid: r.manager_uid ?? '',
    createdAt: r.created_at,
  };
}

function mapSettings(r: Row): CompanySettings {
  return {
    companyName: r.company_name ?? DEFAULT_COMPANY_SETTINGS.companyName,
    workStartTime: r.work_start_time ?? '09:30',
    workEndTime: r.work_end_time ?? '18:00',
    lateGraceMinutes: Number(r.late_grace_minutes ?? 15),
    halfDayHours: Number(r.half_day_hours ?? 4.5),
    weeklyOffDays: Array.isArray(r.weekly_off_days) ? r.weekly_off_days : [5, 6],
    timezone: r.timezone ?? 'Asia/Dhaka',
    requireLocationNote: Boolean(r.require_location_note),
    emailNotificationsEnabled: r.email_notifications_enabled !== false,
    updatedAt: r.updated_at,
  };
}

function mapHoliday(r: Row): Holiday {
  return {
    id: r.id,
    title: r.title ?? '',
    date: r.date ?? '',
    type: r.type === 'company' ? 'company' : 'public',
    createdBy: r.created_by ?? '',
    createdAt: r.created_at,
  };
}

function mapTodo(r: Row): TodoItem {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title ?? '',
    notes: r.notes ?? '',
    priority: r.priority ?? 'medium',
    dueDate: r.due_date ?? '',
    reminderAt: r.reminder_at ?? '',
    recurrence: r.recurrence ?? 'none',
    checklist: Array.isArray(r.checklist) ? (r.checklist as TodoChecklistItem[]) : [],
    isCompleted: Boolean(r.is_completed),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapTask(r: Row): TaskItem {
  return {
    id: r.id,
    title: r.title ?? '',
    description: r.description ?? '',
    status: r.status ?? 'todo',
    priority: r.priority ?? 'medium',
    deadline: r.deadline ?? '',
    departmentId: r.department_id ?? '',
    assigneeIds: Array.isArray(r.assignee_ids) ? r.assignee_ids : [],
    links: Array.isArray(r.links) ? r.links : [],
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    createdBy: r.created_by ?? '',
    completedAt: r.completed_at ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapComment(r: Row): TaskComment {
  return {
    id: r.id,
    body: r.body ?? '',
    authorUid: r.author_uid ?? '',
    authorName: r.author_name ?? '',
    mentions: Array.isArray(r.mentions) ? r.mentions : [],
    createdAt: r.created_at,
  };
}

function mapActivity(r: Row): TaskActivity {
  return {
    id: r.id,
    action: r.action ?? '',
    details: r.details ?? '',
    actorUid: r.actor_uid ?? '',
    actorName: r.actor_name ?? '',
    createdAt: r.created_at,
  };
}

function mapContent(r: Row): ContentItem {
  return {
    id: r.id,
    title: r.title ?? '',
    caption: r.caption ?? '',
    platform: r.platform ?? 'facebook',
    mediaUrl: r.media_url ?? '',
    publishDate: r.publish_date ?? '',
    publishTime: r.publish_time ?? '',
    status: r.status ?? 'idea',
    assigneeId: r.assignee_id ?? '',
    assigneeName: r.assignee_name ?? '',
    departmentId: r.department_id ?? '',
    createdBy: r.created_by ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapAttendance(r: Row): AttendanceRecord {
  return {
    id: r.id,
    userId: r.user_id,
    userName: r.user_name ?? '',
    departmentId: r.department_id ?? '',
    workDate: r.work_date ?? '',
    checkInAt: r.check_in_at ?? '',
    checkOutAt: r.check_out_at ?? '',
    checkInLocation: r.check_in_location ?? '',
    checkOutLocation: r.check_out_location ?? '',
    status: r.status ?? 'present',
    workMinutes: Number(r.work_minutes ?? 0),
    note: r.note ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapLeave(r: Row): LeaveRequest {
  return {
    id: r.id,
    userId: r.user_id,
    userName: r.user_name ?? '',
    departmentId: r.department_id ?? '',
    leaveType: r.leave_type ?? 'casual',
    startDate: r.start_date ?? '',
    endDate: r.end_date ?? '',
    totalDays: Number(r.total_days ?? 1),
    reason: r.reason ?? '',
    status: r.status ?? 'pending',
    reviewedBy: r.reviewed_by ?? '',
    reviewedByName: r.reviewed_by_name ?? '',
    reviewNote: r.review_note ?? '',
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at ?? '',
  };
}

function mapFolder(r: Row): SharedFolder {
  return {
    id: r.id,
    name: r.name ?? '',
    createdBy: r.created_by ?? '',
    createdAt: r.created_at,
  };
}

function mapSharedItem(r: Row): SharedItem {
  return {
    id: r.id,
    folderId: r.folder_id ?? '',
    title: r.title ?? '',
    itemType: r.item_type ?? 'link',
    urlOrContent: r.url_or_content ?? '',
    fileName: r.file_name ?? '',
    fileMime: r.file_mime ?? '',
    fileSize: Number(r.file_size ?? 0),
    fileDataUrl: r.file_data_url ?? '',
    tags: Array.isArray(r.tags) ? r.tags : [],
    visibility: r.visibility ?? 'all',
    departmentId: r.department_id ?? '',
    allowedUserIds: Array.isArray(r.allowed_user_ids) ? r.allowed_user_ids : [],
    publicToken: r.public_token ?? '',
    createdBy: r.created_by ?? '',
    createdByName: r.created_by_name ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapPublicShare(r: Row): PublicShare {
  return {
    id: r.token,
    companyId: r.company_id ?? '',
    itemId: r.item_id ?? '',
    title: r.title ?? '',
    itemType: r.item_type ?? 'link',
    urlOrContent: r.url_or_content ?? '',
    fileName: r.file_name ?? '',
    fileMime: r.file_mime ?? '',
    fileDataUrl: r.file_data_url ?? '',
    passwordHash: r.password_hash ?? '',
    salt: r.salt ?? '',
    requiresPassword: Boolean(r.requires_password ?? r.password_hash),
    isExpired: Boolean(r.is_expired),
    expiresAt: r.expires_at ?? '',
    isActive: r.is_active !== false,
    createdBy: r.created_by ?? '',
    createdAt: r.created_at,
  };
}

function mapNotice(r: Row): Notice {
  return {
    id: r.id,
    title: r.title ?? '',
    body: r.body ?? '',
    isPinned: Boolean(r.is_pinned),
    targetDepartmentId: r.target_department_id ?? '',
    createdBy: r.created_by ?? '',
    createdByName: r.created_by_name ?? '',
    createdAt: r.created_at,
  };
}

function mapNotification(r: Row): AppNotification {
  return {
    id: r.id,
    userId: r.user_id,
    type: (r.type as NotificationType) ?? 'task',
    title: r.title ?? '',
    message: r.message ?? '',
    linkView: (r.link_view as ViewId | '') ?? '',
    isRead: Boolean(r.is_read),
    emailQueued: Boolean(r.email_queued),
    createdAt: r.created_at,
  };
}

export async function resolveCompanyBySlug(slug: string): Promise<CompanySlugRecord | null> {
  const clean = slugifyCompany(slug);
  if (!clean) return null;
  const { data, error } = await supabase.rpc('resolve_company_by_slug', { p_slug: clean });
  if (error) {
    console.warn('Slug resolve failed:', error.message);
    return null;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    slug: row.slug,
    companyId: row.company_id,
    name: row.name,
    industry: row.industry ?? '',
    ownerUid: row.owner_uid,
    isActive: Boolean(row.is_active),
  };
}

export async function fetchUserMemberships(uid: string): Promise<UserCompanyMembership[]> {
  const { data: memRows, error: memErr } = await supabase
    .from('company_members')
    .select('company_id, role, designation, is_active, created_at')
    .eq('uid', uid)
    .limit(50);
  if (memErr) handleDbError(memErr, OperationType.LIST, 'company_members');

  const { data: ownedRows, error: ownErr } = await supabase
    .from('companies')
    .select('id, name, slug, industry, is_active, created_at')
    .eq('owner_uid', uid)
    .limit(50);
  if (ownErr) handleDbError(ownErr, OperationType.LIST, 'companies');

  const memberIds = (memRows ?? []).map((m) => m.company_id);
  const ownedMap = new Map<string, Row>();
  for (const c of ownedRows ?? []) ownedMap.set(c.id, c);

  const missingIds = memberIds.filter((id) => !ownedMap.has(id));
  if (missingIds.length > 0) {
    const { data: extraRows, error: extraErr } = await supabase
      .from('companies')
      .select('id, name, slug, industry, is_active, created_at')
      .in('id', missingIds);
    if (extraErr) handleDbError(extraErr, OperationType.LIST, 'companies');
    for (const c of extraRows ?? []) ownedMap.set(c.id, c);
  }

  const out = new Map<string, UserCompanyMembership>();
  for (const c of ownedRows ?? []) {
    out.set(c.id, {
      companyId: c.id,
      companyName: c.name,
      slug: c.slug,
      industry: c.industry ?? '',
      role: 'admin',
      designation: 'Owner',
      isActive: c.is_active !== false,
      isOwner: true,
      joinedAt: c.created_at,
    });
  }
  for (const m of memRows ?? []) {
    const c = ownedMap.get(m.company_id);
    if (!c) continue;
    const prev = out.get(c.id);
    out.set(c.id, {
      companyId: c.id,
      companyName: c.name,
      slug: c.slug,
      industry: c.industry ?? '',
      role: prev?.role === 'admin' ? 'admin' : ((m.role as UserRole) ?? 'employee'),
      designation: m.designation ?? prev?.designation ?? '',
      isActive: m.is_active !== false && c.is_active !== false,
      isOwner: Boolean(prev?.isOwner),
      joinedAt: m.created_at ?? prev?.joinedAt,
    });
  }
  return Array.from(out.values());
}

export async function deleteCompany(companyId: string): Promise<void> {
  const { error } = await supabase.from('companies').delete().eq('id', companyId);
  if (error) handleDbError(error, OperationType.DELETE, `companies/${companyId}`);
}

export async function fetchCompanyById(companyId: string): Promise<Company | null> {
  const { data, error } = await supabase
    .from('companies')
    .select('*')
    .eq('id', companyId)
    .maybeSingle();
  if (error) handleDbError(error, OperationType.GET, `companies/${companyId}`);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    industry: data.industry ?? '',
    ownerUid: data.owner_uid,
    accentColor: data.accent_color,
    isActive: data.is_active !== false,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function createCompanyWorkspace(params: {
  owner: AppAuthUser;
  name: string;
  slug: string;
  industry?: string;
}): Promise<UserCompanyMembership> {
  const companyId = safeId('cmp');
  const cleanName = params.name.trim().slice(0, 120);
  const cleanSlug = slugifyCompany(params.slug || cleanName);
  const industry = (params.industry ?? '').trim().slice(0, 80);

  if (!cleanName || cleanSlug.length < 2) {
    throw new Error('INVALID_COMPANY_SLUG');
  }

  const existing = await resolveCompanyBySlug(cleanSlug);
  if (existing) {
    throw new Error('SLUG_TAKEN');
  }

  const rawEmail = (params.owner.email ?? '').trim().toLowerCase();
  const isPhoneAcct = rawEmail.endsWith('@phone.kajghor.app');
  const email = isPhoneAcct ? '' : rawEmail;
  const phone = params.owner.phone?.trim() ?? '';
  const fullName = params.owner.displayName?.trim() || phone || (email ? email.split('@')[0] : 'Owner');
  const avatarUrl = params.owner.photoURL || GENERATED_ASSETS.avatarAdmin;
  const joinDate = getDhakaDateStr();

  // Prefer atomic SECURITY DEFINER RPC (handles companies, members, directory, settings in one transaction)
  const { data: rpcData, error: rpcErr } = await supabase.rpc('create_company_workspace', {
    p_company_id: companyId,
    p_name: cleanName,
    p_slug: cleanSlug,
    p_industry: industry,
    p_full_name: fullName,
    p_email: email,
    p_phone: phone,
    p_avatar_url: avatarUrl,
    p_join_date: joinDate,
  });

  if (!rpcErr) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    return {
      companyId: row?.company_id ?? companyId,
      companyName: row?.company_name ?? cleanName,
      slug: row?.slug ?? cleanSlug,
      industry: row?.industry ?? industry,
      role: (row?.role as UserRole) ?? 'admin',
      designation: row?.designation ?? 'Owner',
      isActive: row?.is_active !== false,
      isOwner: true,
    };
  }

  const rpcMissing =
    rpcErr.code === 'PGRST202' ||
    rpcErr.code === '42883' ||
    rpcErr.message.toLowerCase().includes('could not find the function');

  if (!rpcMissing) {
    if (rpcErr.code === '23505' || rpcErr.message.includes('SLUG_TAKEN')) {
      throw new Error('SLUG_TAKEN');
    }
    if (rpcErr.message.includes('INVALID_COMPANY_SLUG')) {
      throw new Error('INVALID_COMPANY_SLUG');
    }
    handleDbError(rpcErr, OperationType.CREATE, 'companies');
  }

  // Fallback for older DB schema where create_company_workspace RPC has not been installed yet
  const { error: cmpErr } = await supabase.from('companies').insert({
    id: companyId,
    name: cleanName,
    slug: cleanSlug,
    industry,
    owner_uid: params.owner.uid,
    accent_color: '#ea580c',
    is_active: true,
  });
  if (cmpErr) {
    if (cmpErr.code === '23505') throw new Error('SLUG_TAKEN');
    handleDbError(cmpErr, OperationType.CREATE, 'companies');
  }

  const { error: memErr } = await supabase.from('company_members').insert({
    company_id: companyId,
    uid: params.owner.uid,
    email,
    phone,
    full_name: fullName,
    avatar_url: avatarUrl,
    designation: 'Owner',
    department_id: '',
    role: 'admin',
    join_date: joinDate,
    is_active: true,
  });
  if (memErr) handleDbError(memErr, OperationType.CREATE, 'company_members');

  const [dirRes, setRes] = await Promise.all([
    supabase.from('company_directory').insert({
      company_id: companyId,
      uid: params.owner.uid,
      full_name: fullName,
      avatar_url: avatarUrl,
      designation: 'Owner',
      department_id: '',
      role: 'admin',
      join_date: joinDate,
      is_active: true,
    }),
    supabase.from('company_settings').insert({
      company_id: companyId,
      company_name: cleanName,
      work_start_time: DEFAULT_COMPANY_SETTINGS.workStartTime,
      work_end_time: DEFAULT_COMPANY_SETTINGS.workEndTime,
      late_grace_minutes: DEFAULT_COMPANY_SETTINGS.lateGraceMinutes,
      half_day_hours: DEFAULT_COMPANY_SETTINGS.halfDayHours,
      weekly_off_days: DEFAULT_COMPANY_SETTINGS.weeklyOffDays,
      timezone: 'Asia/Dhaka',
      require_location_note: false,
      email_notifications_enabled: true,
    }),
  ]);
  if (dirRes.error) handleDbError(dirRes.error, OperationType.CREATE, 'company_directory');
  if (setRes.error) handleDbError(setRes.error, OperationType.CREATE, 'company_settings');

  return {
    companyId,
    companyName: cleanName,
    slug: cleanSlug,
    industry,
    role: 'admin',
    designation: 'Owner',
    isActive: true,
    isOwner: true,
  };
}

export async function joinCompanyBySlug(params: {
  slug: string;
  user: AppAuthUser;
}): Promise<UserCompanyMembership> {
  const cleanSlug = slugifyCompany(params.slug);
  if (!cleanSlug) throw new Error('COMPANY_NOT_FOUND');

  const rawEmail = (params.user.email ?? '').trim().toLowerCase();
  const isPhoneAcct = rawEmail.endsWith('@phone.kajghor.app');
  const email = isPhoneAcct ? '' : rawEmail;
  const userPhone = params.user.phone?.trim() ?? '';
  const fallbackName =
    params.user.displayName?.trim() ||
    userPhone ||
    (email ? email.split('@')[0] : 'Team Member');
  const avatarUrl = params.user.photoURL || GENERATED_ASSETS.avatarEmployee;
  const joinDate = getDhakaDateStr();

  // Prefer atomic SECURITY DEFINER RPC (honors invite role/department securely)
  const { data: rpcData, error: rpcErr } = await supabase.rpc('join_company_by_slug', {
    p_slug: cleanSlug,
    p_full_name: fallbackName,
    p_email: email,
    p_phone: userPhone,
    p_avatar_url: avatarUrl,
    p_join_date: joinDate,
  });

  if (!rpcErr) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!row) throw new Error('COMPANY_NOT_FOUND');
    return {
      companyId: row.company_id,
      companyName: row.company_name,
      slug: row.slug,
      industry: row.industry ?? '',
      role: (row.role as UserRole) ?? 'employee',
      designation: row.designation ?? 'Team Member',
      isActive: row.is_active !== false,
    };
  }

  const rpcMissing =
    rpcErr.code === 'PGRST202' ||
    rpcErr.code === '42883' ||
    rpcErr.message.toLowerCase().includes('could not find the function');

  if (!rpcMissing) {
    if (rpcErr.code === 'P0002' || rpcErr.message.includes('COMPANY_NOT_FOUND')) {
      throw new Error('COMPANY_NOT_FOUND');
    }
    if (
      rpcErr.message.includes('NOT_AUTHORIZED') ||
      rpcErr.message.includes('APPROVAL_PENDING')
    ) {
      throw new Error('NOT_AUTHORIZED');
    }
    handleDbError(rpcErr, OperationType.CREATE, 'company_members');
  }

  const rec = await resolveCompanyBySlug(cleanSlug);
  if (!rec || !rec.isActive) {
    throw new Error('COMPANY_NOT_FOUND');
  }
  const companyId = rec.companyId;
  const uid = params.user.uid;

  let invite: Row | null = null;
  if (email) {
    const { data: invData } = await supabase.rpc('get_my_invite', { p_company_id: companyId });
    invite = Array.isArray(invData) ? invData[0] ?? null : invData ?? null;
  }

  const fullName = invite?.full_name?.trim() || fallbackName;
  const designation = invite?.designation || (rec.ownerUid === uid ? 'Owner' : 'Team Member');
  const effectiveJoinDate = invite?.join_date || joinDate;
  const isActive = invite ? invite.is_active !== false : true;
  const assignedRole: UserRole = rec.ownerUid === uid ? 'admin' : 'employee';

  if (rec.ownerUid !== uid && !invite) {
    const { data: existingCheck } = await supabase
      .from('company_members')
      .select('uid, role, designation, is_active')
      .eq('company_id', companyId)
      .eq('uid', uid)
      .maybeSingle();
    if (!existingCheck) {
      throw new Error('NOT_AUTHORIZED');
    }
  }

  const { data: existing, error: exErr } = await supabase
    .from('company_members')
    .select('uid, role, designation, is_active')
    .eq('company_id', companyId)
    .eq('uid', uid)
    .maybeSingle();
  if (exErr) handleDbError(exErr, OperationType.GET, 'company_members');

  if (!existing) {
    const { error: memErr } = await supabase.from('company_members').insert({
      company_id: companyId,
      uid,
      email,
      phone: invite?.phone || userPhone,
      full_name: fullName,
      avatar_url: avatarUrl,
      designation,
      department_id: invite?.department_id ?? '',
      role: assignedRole,
      join_date: effectiveJoinDate,
      is_active: isActive,
    });
    if (memErr) handleDbError(memErr, OperationType.CREATE, 'company_members');

    const { error: dirErr } = await supabase.from('company_directory').upsert({
      company_id: companyId,
      uid,
      full_name: fullName,
      avatar_url: avatarUrl,
      designation,
      department_id: invite?.department_id ?? '',
      role: assignedRole,
      join_date: effectiveJoinDate,
      is_active: isActive,
    });
    if (dirErr) handleDbError(dirErr, OperationType.CREATE, 'company_directory');
  }

  return {
    companyId,
    companyName: rec.name,
    slug: rec.slug,
    industry: rec.industry ?? '',
    role: (existing?.role as UserRole) ?? assignedRole,
    designation: existing?.designation ?? designation,
    isActive: existing ? existing.is_active !== false : isActive,
  };
}

export async function requestOrJoinCompanyBySlug(params: {
  slug: string;
  user: AppAuthUser;
}): Promise<JoinCompanyResult> {
  const cleanSlug = slugifyCompany(params.slug);
  if (!cleanSlug) throw new Error('COMPANY_NOT_FOUND');

  const rawEmail = (params.user.email ?? '').trim().toLowerCase();
  const isPhoneAcct = rawEmail.endsWith('@phone.kajghor.app');
  const email = isPhoneAcct ? '' : rawEmail;
  const userPhone = params.user.phone?.trim() ?? '';
  const fallbackName =
    params.user.displayName?.trim() ||
    userPhone ||
    (email ? email.split('@')[0] : 'Team Member');
  const avatarUrl = params.user.photoURL || GENERATED_ASSETS.avatarEmployee;
  const joinDate = getDhakaDateStr();

  const { data: rpcData, error: rpcErr } = await supabase.rpc('request_or_join_company_by_slug', {
    p_slug: cleanSlug,
    p_full_name: fallbackName,
    p_email: email,
    p_phone: userPhone,
    p_avatar_url: avatarUrl,
    p_join_date: joinDate,
  });

  if (!rpcErr) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!row) throw new Error('COMPANY_NOT_FOUND');
    const rawStatus = String(row.join_status ?? 'unauthorized');
    const joinStatus: JoinCompanyResult['joinStatus'] =
      rawStatus === 'active'
        ? 'active'
        : rawStatus === 'disabled'
          ? 'disabled'
          : 'unauthorized';
    return {
      joinStatus,
      membership: {
        companyId: row.company_id,
        companyName: row.company_name,
        slug: row.slug,
        industry: row.industry ?? '',
        role: (row.role as UserRole) ?? 'employee',
        designation: row.designation ?? 'Team Member',
        isActive: row.is_active !== false,
      },
    };
  }

  const rpcMissing =
    rpcErr.code === 'PGRST202' ||
    rpcErr.code === '42883' ||
    rpcErr.message.toLowerCase().includes('could not find the function');

  if (!rpcMissing) {
    if (rpcErr.code === 'P0002' || rpcErr.message.includes('COMPANY_NOT_FOUND')) {
      throw new Error('COMPANY_NOT_FOUND');
    }
    if (rpcErr.message.includes('NOT_AUTHORIZED') || rpcErr.message.includes('APPROVAL_PENDING')) {
      const rec = await resolveCompanyBySlug(cleanSlug);
      return {
        joinStatus: 'unauthorized',
        membership: {
          companyId: rec?.companyId ?? '',
          companyName: rec?.name ?? cleanSlug,
          slug: cleanSlug,
          industry: rec?.industry ?? '',
          role: 'employee',
          designation: '',
          isActive: false,
        },
      };
    }
    handleDbError(rpcErr, OperationType.GET, 'company_members');
  }

  // Fallback for older SQL schema before re-running supabase/schema.sql
  try {
    const membership = await joinCompanyBySlug(params);
    return {
      joinStatus: membership.isActive ? 'active' : 'disabled',
      membership,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('NOT_AUTHORIZED') || err.message.includes('APPROVAL_PENDING'))
    ) {
      const rec = await resolveCompanyBySlug(cleanSlug);
      return {
        joinStatus: 'unauthorized',
        membership: {
          companyId: rec?.companyId ?? '',
          companyName: rec?.name ?? cleanSlug,
          slug: cleanSlug,
          industry: rec?.industry ?? '',
          role: 'employee',
          designation: '',
          isActive: false,
        },
      };
    }
    throw err;
  }
}

export async function ensureCompanyMemberProfile(
  companyId: string,
  user: AppAuthUser,
): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('company_members')
    .select('*')
    .eq('company_id', companyId)
    .eq('uid', user.uid)
    .maybeSingle();
  if (error) handleDbError(error, OperationType.GET, 'company_members');
  if (data) return mapMember(data);

  const company = await fetchCompanyById(companyId);
  const rawEmail = (user.email ?? '').trim().toLowerCase();
  const isPhoneAcct = rawEmail.endsWith('@phone.kajghor.app');
  const email = isPhoneAcct ? '' : rawEmail;
  const phone = user.phone?.trim() ?? '';
  const isOwner = company?.ownerUid === user.uid;

  // Platform owner inspecting another user's workspace gets an in-memory admin profile
  // so they don't pollute the customer's employee directory or attendance sheet.
  if (!isOwner && isPlatformOwnerEmail(user.email)) {
    return {
      uid: user.uid,
      email,
      phone,
      fullName: user.displayName?.trim() || 'Software Owner',
      avatarUrl: user.photoURL || GENERATED_ASSETS.avatarAdmin,
      designation: 'Software Owner',
      departmentId: '',
      role: 'admin',
      joinDate: getDhakaDateStr(),
      isActive: true,
      annualLeaveQuota: 14,
      sickLeaveQuota: 10,
      casualLeaveQuota: 10,
      preferredLang: 'bn',
      preferredTheme: 'light',
    };
  }

  const fullName = user.displayName?.trim() || phone || (email ? email.split('@')[0] : 'Team Member');
  const avatarUrl = user.photoURL || (isOwner ? GENERATED_ASSETS.avatarAdmin : GENERATED_ASSETS.avatarEmployee);
  const role: UserRole = isOwner ? 'admin' : 'employee';
  const joinDate = getDhakaDateStr();

  const row = {
    company_id: companyId,
    uid: user.uid,
    email,
    phone,
    full_name: fullName,
    avatar_url: avatarUrl,
    designation: isOwner ? 'Owner' : 'Team Member',
    department_id: '',
    role,
    join_date: joinDate,
    is_active: true,
  };

  const { error: insErr } = await supabase.from('company_members').insert(row);
  if (insErr) handleDbError(insErr, OperationType.CREATE, 'company_members');

  const { error: dirErr } = await supabase.from('company_directory').upsert({
    company_id: companyId,
    uid: user.uid,
    full_name: fullName,
    avatar_url: avatarUrl,
    designation: row.designation,
    department_id: '',
    role,
    join_date: joinDate,
    is_active: true,
  });
  if (dirErr) handleDbError(dirErr, OperationType.CREATE, 'company_directory');

  return mapMember(row);
}

export async function fetchCompanySettings(companyId: string, fallbackName?: string): Promise<CompanySettings> {
  const { data, error } = await supabase
    .from('company_settings')
    .select('*')
    .eq('company_id', companyId)
    .maybeSingle();
  if (error) handleDbError(error, OperationType.GET, 'company_settings');
  if (data) return mapSettings(data);
  return { ...DEFAULT_COMPANY_SETTINGS, companyName: fallbackName || DEFAULT_COMPANY_SETTINGS.companyName };
}

export async function saveCompanySettings(companyId: string, settings: CompanySettings): Promise<void> {
  const cleanName = settings.companyName.trim().slice(0, 120) || 'Workspace';
  const { error } = await supabase.from('company_settings').upsert({
    company_id: companyId,
    company_name: cleanName,
    work_start_time: settings.workStartTime,
    work_end_time: settings.workEndTime,
    late_grace_minutes: Number(settings.lateGraceMinutes) || 0,
    half_day_hours: Number(settings.halfDayHours) || 4.5,
    weekly_off_days: Array.isArray(settings.weeklyOffDays) ? settings.weeklyOffDays.slice(0, 7) : [5, 6],
    timezone: 'Asia/Dhaka',
    require_location_note: Boolean(settings.requireLocationNote),
    email_notifications_enabled: Boolean(settings.emailNotificationsEnabled),
    updated_at: new Date().toISOString(),
  });
  if (error) handleDbError(error, OperationType.WRITE, 'company_settings');

  const { error: cmpErr } = await supabase
    .from('companies')
    .update({ name: cleanName, updated_at: new Date().toISOString() })
    .eq('id', companyId);
  if (cmpErr) handleDbError(cmpErr, OperationType.UPDATE, 'companies');
}

export async function updateMemberProfile(
  companyId: string,
  uid: string,
  updates: {
    fullName: string;
    phone: string;
    avatarUrl: string;
    preferredLang: 'bn' | 'en';
    preferredTheme: 'light' | 'dark';
  },
): Promise<void> {
  const cleanName = updates.fullName.trim().slice(0, 120);
  const cleanAvatar = updates.avatarUrl.trim().slice(0, 500);
  const { error } = await supabase
    .from('company_members')
    .update({
      full_name: cleanName,
      phone: updates.phone.trim().slice(0, 40),
      avatar_url: cleanAvatar,
      preferred_lang: updates.preferredLang,
      preferred_theme: updates.preferredTheme,
      updated_at: new Date().toISOString(),
    })
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (error) handleDbError(error, OperationType.UPDATE, 'company_members');

  const { error: dirErr } = await supabase
    .from('company_directory')
    .update({
      full_name: cleanName,
      avatar_url: cleanAvatar,
      updated_at: new Date().toISOString(),
    })
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (dirErr) handleDbError(dirErr, OperationType.UPDATE, 'company_directory');
}

export async function fetchDepartments(companyId: string): Promise<Department[]> {
  const { data, error } = await supabase
    .from('company_departments')
    .select('*')
    .eq('company_id', companyId)
    .limit(50);
  if (error) handleDbError(error, OperationType.LIST, 'company_departments');
  return (data ?? []).map(mapDepartment);
}

export async function createDepartment(
  companyId: string,
  payload: { name: string; nameBn: string; managerUid: string },
): Promise<void> {
  const { error } = await supabase.from('company_departments').insert({
    company_id: companyId,
    id: safeId('dept'),
    name: payload.name.trim().slice(0, 100),
    name_bn: payload.nameBn.trim().slice(0, 100),
    manager_uid: payload.managerUid.trim() || null,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'company_departments');
}

export async function updateDepartment(
  companyId: string,
  id: string,
  payload: { name: string; nameBn: string },
): Promise<void> {
  const { error } = await supabase
    .from('company_departments')
    .update({
      name: payload.name.trim().slice(0, 100),
      name_bn: payload.nameBn.trim().slice(0, 100),
    })
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.UPDATE, `company_departments/${id}`);
}

export async function deleteDepartment(companyId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('company_departments')
    .delete()
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.DELETE, `company_departments/${id}`);

  // Cleanly detach deleted department ID from referencing rows so no stale labels remain
  await Promise.all([
    supabase.from('company_members').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('company_directory').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('company_invites').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('company_tasks').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('content_items').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('shared_items').update({ department_id: '' }).eq('company_id', companyId).eq('department_id', id),
    supabase.from('notices').update({ target_department_id: '' }).eq('company_id', companyId).eq('target_department_id', id),
  ]);
}

export async function fetchDirectory(companyId: string): Promise<DirectoryMember[]> {
  const { data, error } = await supabase
    .from('company_directory')
    .select('*')
    .eq('company_id', companyId)
    .limit(200);
  if (error) handleDbError(error, OperationType.LIST, 'company_directory');
  return (data ?? []).map(mapDirectory);
}

export async function fetchUsersScoped(companyId: string, profile: UserProfile): Promise<UserProfile[]> {
  if (profile.role === 'admin') {
    const { data, error } = await supabase
      .from('company_members')
      .select('*')
      .eq('company_id', companyId)
      .limit(200);
    if (error) handleDbError(error, OperationType.LIST, 'company_members');
    return (data ?? []).map(mapMember);
  }
  if (profile.role === 'manager' && profile.departmentId) {
    const { data, error } = await supabase
      .from('company_members')
      .select('*')
      .eq('company_id', companyId)
      .eq('department_id', profile.departmentId)
      .limit(100);
    if (error) handleDbError(error, OperationType.LIST, 'company_members');
    return (data ?? []).map(mapMember);
  }
  return [profile];
}

export async function updateMemberAdmin(
  companyId: string,
  uid: string,
  updates: { role: UserRole; designation: string; departmentId: string; isActive: boolean },
): Promise<void> {
  const cleanDesig = updates.designation.trim().slice(0, 120);
  const now = new Date().toISOString();
  const { error: mErr } = await supabase
    .from('company_members')
    .update({
      role: updates.role,
      designation: cleanDesig,
      department_id: updates.departmentId,
      is_active: updates.isActive,
      updated_at: now,
    })
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (mErr) handleDbError(mErr, OperationType.UPDATE, 'company_members');

  const { error: dErr } = await supabase
    .from('company_directory')
    .update({
      role: updates.role,
      designation: cleanDesig,
      department_id: updates.departmentId,
      is_active: updates.isActive,
      updated_at: now,
    })
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (dErr) handleDbError(dErr, OperationType.UPDATE, 'company_directory');
}

export async function removeCompanyMember(companyId: string, uid: string, email?: string): Promise<void> {
  const { error: mErr } = await supabase
    .from('company_members')
    .delete()
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (mErr) handleDbError(mErr, OperationType.DELETE, `company_members/${uid}`);

  const { error: dErr } = await supabase
    .from('company_directory')
    .delete()
    .eq('company_id', companyId)
    .eq('uid', uid);
  if (dErr) handleDbError(dErr, OperationType.DELETE, `company_directory/${uid}`);

  // Clean up any matching invite so a removed member cannot auto-rejoin
  const cleanEmail = (email ?? '').trim().toLowerCase();
  if (cleanEmail) {
    await supabase
      .from('company_invites')
      .delete()
      .eq('company_id', companyId)
      .eq('email_key', encodeEmailKey(cleanEmail));
  }
}

export async function fetchInvites(companyId: string, isAdminUser: boolean): Promise<EmployeeInvite[]> {
  if (!isAdminUser) return [];
  const { data, error } = await supabase
    .from('company_invites')
    .select('*')
    .eq('company_id', companyId)
    .limit(100);
  if (error) handleDbError(error, OperationType.LIST, 'company_invites');
  return (data ?? []).map(mapInvite);
}

export async function upsertInvite(
  companyId: string,
  payload: {
    email: string;
    fullName: string;
    phone: string;
    designation: string;
    departmentId: string;
    role: UserRole;
    joinDate: string;
    createdBy: string;
  },
): Promise<void> {
  const key = encodeEmailKey(payload.email);
  const { error } = await supabase.from('company_invites').upsert({
    company_id: companyId,
    email_key: key,
    email: payload.email.trim().toLowerCase(),
    full_name: payload.fullName.trim().slice(0, 120),
    phone: payload.phone.trim().slice(0, 40),
    designation: payload.designation.trim().slice(0, 120),
    department_id: payload.departmentId,
    role: payload.role,
    join_date: payload.joinDate,
    is_active: true,
    created_by: payload.createdBy,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'company_invites');
}

export async function deleteInvite(companyId: string, emailKey: string): Promise<void> {
  const { error } = await supabase
    .from('company_invites')
    .delete()
    .eq('company_id', companyId)
    .eq('email_key', emailKey);
  if (error) handleDbError(error, OperationType.DELETE, `company_invites/${emailKey}`);
}

export async function adminActivateCreatedMember(
  companyId: string,
  payload: {
    uid: string;
    email: string;
    phone: string;
    fullName: string;
    designation: string;
    departmentId: string;
    role: UserRole;
    joinDate: string;
  },
): Promise<{ activatedDirectly: boolean }> {
  const { error } = await supabase.rpc('admin_activate_created_member', {
    p_company_id: companyId,
    p_uid: payload.uid,
    p_email: payload.email.trim().toLowerCase(),
    p_phone: payload.phone.trim().slice(0, 40),
    p_full_name: payload.fullName.trim().slice(0, 120),
    p_designation: payload.designation.trim().slice(0, 120),
    p_department_id: payload.departmentId,
    p_role: payload.role,
    p_join_date: payload.joinDate,
  });

  if (!error) return { activatedDirectly: true };

  const rpcMissing =
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    error.message.toLowerCase().includes('could not find the function');

  if (!rpcMissing) {
    handleDbError(error, OperationType.CREATE, 'company_members');
  }

  // Fallback when SQL migration hasn't been re-run yet
  const { error: memErr } = await supabase.from('company_members').upsert({
    company_id: companyId,
    uid: payload.uid,
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim().slice(0, 40),
    full_name: payload.fullName.trim().slice(0, 120),
    avatar_url: '',
    designation: payload.designation.trim().slice(0, 120),
    department_id: payload.departmentId,
    role: payload.role,
    join_date: payload.joinDate,
    is_active: true,
  });
  if (memErr) handleDbError(memErr, OperationType.CREATE, 'company_members');

  const { error: dirErr } = await supabase.from('company_directory').upsert({
    company_id: companyId,
    uid: payload.uid,
    full_name: payload.fullName.trim().slice(0, 120),
    avatar_url: '',
    designation: payload.designation.trim().slice(0, 120),
    department_id: payload.departmentId,
    role: payload.role,
    join_date: payload.joinDate,
    is_active: true,
  });
  if (dirErr) handleDbError(dirErr, OperationType.CREATE, 'company_directory');

  return { activatedDirectly: false };
}

export async function adminResetMemberPassword(
  companyId: string,
  targetUid: string,
  newPassword: string,
): Promise<void> {
  const { error } = await supabase.rpc('admin_reset_member_password', {
    p_company_id: companyId,
    p_target_uid: targetUid,
    p_new_password: newPassword,
  });
  if (error) {
    handleDbError(error, OperationType.UPDATE, `auth.users/${targetUid}`);
  }
}

export async function fetchHolidays(companyId: string): Promise<Holiday[]> {
  const { data, error } = await supabase
    .from('company_holidays')
    .select('*')
    .eq('company_id', companyId)
    .order('date', { ascending: true })
    .limit(100);
  if (error) handleDbError(error, OperationType.LIST, 'company_holidays');
  return (data ?? []).map(mapHoliday);
}

export async function createHoliday(
  companyId: string,
  payload: { title: string; date: string; type: 'public' | 'company'; createdBy: string },
): Promise<void> {
  const { error } = await supabase.from('company_holidays').insert({
    company_id: companyId,
    id: safeId('hol'),
    title: payload.title.trim().slice(0, 120),
    date: payload.date,
    type: payload.type,
    created_by: payload.createdBy,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'company_holidays');
}

export async function deleteHoliday(companyId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('company_holidays')
    .delete()
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.DELETE, 'company_holidays');
}

export async function fetchTodos(companyId: string, uid: string): Promise<TodoItem[]> {
  const { data, error } = await supabase
    .from('company_todos')
    .select('*')
    .eq('company_id', companyId)
    .eq('user_id', uid)
    .limit(150);
  if (error) handleDbError(error, OperationType.LIST, 'company_todos');
  return (data ?? []).map(mapTodo);
}

export async function upsertTodo(
  companyId: string,
  payload: Omit<TodoItem, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const { error } = await supabase.from('company_todos').upsert({
    company_id: companyId,
    id: payload.id,
    user_id: payload.userId,
    title: payload.title.trim().slice(0, 200),
    notes: (payload.notes ?? '').trim().slice(0, 2000),
    priority: payload.priority,
    due_date: payload.dueDate ?? '',
    reminder_at: payload.reminderAt ?? '',
    recurrence: payload.recurrence,
    checklist: (payload.checklist ?? []).slice(0, 30),
    is_completed: Boolean(payload.isCompleted),
    updated_at: new Date().toISOString(),
  });
  if (error) handleDbError(error, OperationType.WRITE, 'company_todos');
}

export async function deleteTodo(companyId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('company_todos')
    .delete()
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.DELETE, 'company_todos');
}

export async function fetchTasksScoped(companyId: string, _profile: UserProfile): Promise<TaskItem[]> {
  const { data, error } = await supabase
    .from('company_tasks')
    .select('*')
    .eq('company_id', companyId)
    .limit(150);
  if (error) handleDbError(error, OperationType.LIST, 'company_tasks');
  return (data ?? []).map(mapTask);
}

export async function upsertTask(
  companyId: string,
  payload: Omit<TaskItem, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const { error } = await supabase.from('company_tasks').upsert({
    company_id: companyId,
    id: payload.id,
    title: payload.title.trim().slice(0, 200),
    description: (payload.description ?? '').trim().slice(0, 4000),
    status: payload.status,
    priority: payload.priority,
    deadline: payload.deadline ?? '',
    department_id: payload.departmentId ?? '',
    assignee_ids: (payload.assigneeIds ?? []).slice(0, 25),
    links: (payload.links ?? []).slice(0, 15),
    attachments: (payload.attachments ?? []).slice(0, 15),
    created_by: payload.createdBy,
    completed_at: payload.completedAt ?? '',
    updated_at: new Date().toISOString(),
  });
  if (error) handleDbError(error, OperationType.WRITE, 'company_tasks');
}

export async function updateTaskStatus(
  companyId: string,
  taskId: string,
  status: TaskItem['status'],
  completedAt: string,
): Promise<void> {
  const { error } = await supabase
    .from('company_tasks')
    .update({ status, completed_at: completedAt, updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('id', taskId);
  if (error) handleDbError(error, OperationType.UPDATE, 'company_tasks');
}

export async function deleteTask(companyId: string, taskId: string): Promise<void> {
  const { error } = await supabase
    .from('company_tasks')
    .delete()
    .eq('company_id', companyId)
    .eq('id', taskId);
  if (error) handleDbError(error, OperationType.DELETE, 'company_tasks');
}

export async function fetchTaskComments(companyId: string, taskId: string): Promise<TaskComment[]> {
  const { data, error } = await supabase
    .from('task_comments')
    .select('*')
    .eq('company_id', companyId)
    .eq('task_id', taskId)
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) handleDbError(error, OperationType.LIST, 'task_comments');
  return (data ?? []).map(mapComment);
}

export async function addTaskComment(
  companyId: string,
  taskId: string,
  payload: { body: string; authorUid: string; authorName: string; mentions: string[] },
): Promise<void> {
  const { error } = await supabase.from('task_comments').insert({
    company_id: companyId,
    task_id: taskId,
    id: safeId('cmt'),
    body: payload.body.trim().slice(0, 2000),
    author_uid: payload.authorUid,
    author_name: payload.authorName.slice(0, 120),
    mentions: payload.mentions.slice(0, 20),
  });
  if (error) handleDbError(error, OperationType.CREATE, 'task_comments');
}

export async function deleteTaskComment(
  companyId: string,
  taskId: string,
  commentId: string,
): Promise<void> {
  const { error } = await supabase
    .from('task_comments')
    .delete()
    .eq('company_id', companyId)
    .eq('task_id', taskId)
    .eq('id', commentId);
  if (error) handleDbError(error, OperationType.DELETE, `task_comments/${commentId}`);
}

export async function fetchTaskActivities(companyId: string, taskId: string): Promise<TaskActivity[]> {
  const { data, error } = await supabase
    .from('task_activities')
    .select('*')
    .eq('company_id', companyId)
    .eq('task_id', taskId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) handleDbError(error, OperationType.LIST, 'task_activities');
  return (data ?? []).map(mapActivity);
}

export async function logTaskActivity(
  companyId: string,
  taskId: string,
  action: string,
  details: string,
  actorUid: string,
  actorName: string,
): Promise<void> {
  const { error } = await supabase.from('task_activities').insert({
    company_id: companyId,
    task_id: taskId,
    id: safeId('act'),
    action: action.slice(0, 80),
    details: details.slice(0, 500),
    actor_uid: actorUid,
    actor_name: actorName.slice(0, 120),
  });
  if (error) console.warn('Activity log failed:', error.message);
}

export async function fetchContentScoped(companyId: string, _profile: UserProfile): Promise<ContentItem[]> {
  const { data, error } = await supabase
    .from('content_items')
    .select('*')
    .eq('company_id', companyId)
    .limit(150);
  if (error) handleDbError(error, OperationType.LIST, 'content_items');
  return (data ?? []).map(mapContent);
}

export async function upsertContentItem(
  companyId: string,
  payload: Omit<ContentItem, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const { error } = await supabase.from('content_items').upsert({
    company_id: companyId,
    id: payload.id,
    title: payload.title.trim().slice(0, 200),
    caption: (payload.caption ?? '').trim().slice(0, 3000),
    platform: payload.platform,
    media_url: (payload.mediaUrl ?? '').trim().slice(0, 600),
    publish_date: payload.publishDate,
    publish_time: payload.publishTime ?? '',
    status: payload.status,
    assignee_id: payload.assigneeId ?? '',
    assignee_name: payload.assigneeName ?? '',
    department_id: payload.departmentId ?? '',
    created_by: payload.createdBy,
    updated_at: new Date().toISOString(),
  });
  if (error) handleDbError(error, OperationType.WRITE, 'content_items');
}

export async function rescheduleContentItem(
  companyId: string,
  itemId: string,
  publishDate: string,
): Promise<void> {
  const { error } = await supabase
    .from('content_items')
    .update({ publish_date: publishDate, updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('id', itemId);
  if (error) handleDbError(error, OperationType.UPDATE, 'content_items');
}

export async function deleteContentItem(companyId: string, itemId: string): Promise<void> {
  const { error } = await supabase
    .from('content_items')
    .delete()
    .eq('company_id', companyId)
    .eq('id', itemId);
  if (error) handleDbError(error, OperationType.DELETE, 'content_items');
}

export async function fetchAttendanceScoped(companyId: string, _profile: UserProfile): Promise<AttendanceRecord[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('company_id', companyId)
    .order('work_date', { ascending: false })
    .limit(300);
  if (error) handleDbError(error, OperationType.LIST, 'attendance');
  return (data ?? []).map(mapAttendance);
}

export async function createAttendanceRecord(
  companyId: string,
  payload: Omit<AttendanceRecord, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const { error } = await supabase.from('attendance').upsert({
    company_id: companyId,
    id: payload.id,
    user_id: payload.userId,
    user_name: payload.userName.slice(0, 120),
    department_id: payload.departmentId ?? '',
    work_date: payload.workDate,
    check_in_at: payload.checkInAt ?? '',
    check_out_at: payload.checkOutAt ?? '',
    check_in_location: (payload.checkInLocation ?? '').slice(0, 200),
    check_out_location: (payload.checkOutLocation ?? '').slice(0, 200),
    status: payload.status,
    work_minutes: payload.workMinutes,
    note: (payload.note ?? '').slice(0, 500),
    updated_at: new Date().toISOString(),
  });
  if (error) handleDbError(error, OperationType.CREATE, 'attendance');
}

export async function updateAttendanceCheckout(
  companyId: string,
  recordId: string,
  updates: {
    checkOutAt: string;
    checkOutLocation: string;
    workMinutes: number;
    status: AttendanceRecord['status'];
    note?: string;
  },
): Promise<void> {
  const { error } = await supabase
    .from('attendance')
    .update({
      check_out_at: updates.checkOutAt,
      check_out_location: updates.checkOutLocation.slice(0, 200),
      work_minutes: updates.workMinutes,
      status: updates.status,
      note: (updates.note ?? '').slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq('company_id', companyId)
    .eq('id', recordId);
  if (error) handleDbError(error, OperationType.UPDATE, 'attendance');
}

export async function fetchLeavesScoped(companyId: string, _profile: UserProfile): Promise<LeaveRequest[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(150);
  if (error) handleDbError(error, OperationType.LIST, 'leave_requests');
  return (data ?? []).map(mapLeave);
}

export async function createLeaveRequest(
  companyId: string,
  payload: Omit<LeaveRequest, 'createdAt'>,
): Promise<void> {
  const { error } = await supabase.from('leave_requests').insert({
    company_id: companyId,
    id: payload.id,
    user_id: payload.userId,
    user_name: payload.userName.slice(0, 120),
    department_id: payload.departmentId ?? '',
    leave_type: payload.leaveType,
    start_date: payload.startDate,
    end_date: payload.endDate,
    total_days: payload.totalDays,
    reason: payload.reason.trim().slice(0, 1000),
    status: 'pending',
  });
  if (error) handleDbError(error, OperationType.CREATE, 'leave_requests');
}

export async function updateLeaveStatus(
  companyId: string,
  leaveId: string,
  updates: {
    status: 'approved' | 'rejected';
    reviewedBy: string;
    reviewedByName: string;
    reviewNote: string;
    reviewedAt: string;
  },
): Promise<void> {
  const { error } = await supabase
    .from('leave_requests')
    .update({
      status: updates.status,
      reviewed_by: updates.reviewedBy,
      reviewed_by_name: updates.reviewedByName,
      review_note: updates.reviewNote,
      reviewed_at: updates.reviewedAt,
    })
    .eq('company_id', companyId)
    .eq('id', leaveId);
  if (error) handleDbError(error, OperationType.UPDATE, 'leave_requests');
}

export async function deleteLeaveRequest(companyId: string, leaveId: string): Promise<void> {
  const { error } = await supabase
    .from('leave_requests')
    .delete()
    .eq('company_id', companyId)
    .eq('id', leaveId);
  if (error) handleDbError(error, OperationType.DELETE, `leave_requests/${leaveId}`);
}

export async function fetchSharedFolders(companyId: string): Promise<SharedFolder[]> {
  const { data, error } = await supabase
    .from('shared_folders')
    .select('*')
    .eq('company_id', companyId)
    .limit(80);
  if (error) handleDbError(error, OperationType.LIST, 'shared_folders');
  return (data ?? []).map(mapFolder);
}

export async function createSharedFolder(
  companyId: string,
  name: string,
  createdBy: string,
): Promise<void> {
  const { error } = await supabase.from('shared_folders').insert({
    company_id: companyId,
    id: safeId('fld'),
    name: name.trim().slice(0, 100),
    created_by: createdBy,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'shared_folders');
}

export async function deleteSharedFolder(companyId: string, folderId: string): Promise<void> {
  const { error } = await supabase
    .from('shared_folders')
    .delete()
    .eq('company_id', companyId)
    .eq('id', folderId);
  if (error) handleDbError(error, OperationType.DELETE, `shared_folders/${folderId}`);

  // Move items out of deleted folder to root instead of leaving dead folder_id
  const { error: mvErr } = await supabase
    .from('shared_items')
    .update({ folder_id: '', updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('folder_id', folderId);
  if (mvErr) console.warn('Folder item cleanup skipped:', mvErr.message);
}

export async function fetchSharedItemsScoped(companyId: string, _profile: UserProfile): Promise<SharedItem[]> {
  const { data, error } = await supabase
    .from('shared_items')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(150);
  if (error) handleDbError(error, OperationType.LIST, 'shared_items');
  return (data ?? []).map(mapSharedItem);
}

export async function createSharedItem(
  companyId: string,
  payload: Omit<SharedItem, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const { error } = await supabase.from('shared_items').insert({
    company_id: companyId,
    id: payload.id,
    folder_id: payload.folderId ?? '',
    title: payload.title.trim().slice(0, 200),
    item_type: payload.itemType,
    url_or_content: (payload.urlOrContent ?? '').trim().slice(0, 5000),
    file_name: payload.fileName ?? '',
    file_mime: payload.fileMime ?? '',
    file_size: payload.fileSize ?? 0,
    file_data_url: payload.fileDataUrl ?? '',
    tags: (payload.tags ?? []).slice(0, 10),
    visibility: payload.visibility,
    department_id: payload.departmentId ?? '',
    allowed_user_ids: (payload.allowedUserIds ?? []).slice(0, 30),
    public_token: payload.publicToken ?? '',
    created_by: payload.createdBy,
    created_by_name: payload.createdByName,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'shared_items');
}

export async function deleteSharedItem(companyId: string, itemId: string): Promise<void> {
  const { error } = await supabase
    .from('shared_items')
    .delete()
    .eq('company_id', companyId)
    .eq('id', itemId);
  if (error) handleDbError(error, OperationType.DELETE, 'shared_items');

  const { error: shareErr } = await supabase
    .from('public_shares')
    .delete()
    .eq('company_id', companyId)
    .eq('item_id', itemId);
  if (shareErr) console.warn('Linked public share cleanup skipped:', shareErr.message);
}

export async function upsertPublicShare(
  companyId: string,
  payload: Omit<PublicShare, 'createdAt'>,
): Promise<void> {
  const { error } = await supabase.from('public_shares').upsert({
    token: payload.id,
    company_id: companyId,
    item_id: payload.itemId,
    title: payload.title,
    item_type: payload.itemType,
    url_or_content: payload.urlOrContent ?? '',
    file_name: payload.fileName ?? '',
    file_mime: payload.fileMime ?? '',
    file_data_url: payload.fileDataUrl ?? '',
    password_hash: payload.passwordHash ?? '',
    salt: payload.salt ?? '',
    expires_at: payload.expiresAt ?? '',
    is_active: payload.isActive,
    created_by: payload.createdBy,
  });
  if (error) handleDbError(error, OperationType.WRITE, 'public_shares');

  const { error: itemErr } = await supabase
    .from('shared_items')
    .update({ public_token: payload.id, updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('id', payload.itemId);
  if (itemErr) handleDbError(itemErr, OperationType.UPDATE, 'shared_items');
}

export async function revokePublicShare(
  companyId: string,
  itemId: string,
  token: string,
): Promise<void> {
  const { error } = await supabase
    .from('public_shares')
    .delete()
    .eq('company_id', companyId)
    .eq('token', token);
  if (error) handleDbError(error, OperationType.DELETE, `public_shares/${token}`);

  const { error: itemErr } = await supabase
    .from('shared_items')
    .update({ public_token: '', updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('id', itemId);
  if (itemErr) handleDbError(itemErr, OperationType.UPDATE, 'shared_items');
}

export async function fetchPublicShare(token: string): Promise<PublicShare | null> {
  const { data, error } = await supabase.rpc('get_public_share', { p_token: token });
  if (error) handleDbError(error, OperationType.GET, 'public_shares');
  const row = Array.isArray(data) ? data[0] : data;
  return row ? mapPublicShare(row) : null;
}

export async function unlockPublicShare(token: string, password: string): Promise<PublicShare | null> {
  const { data, error } = await supabase.rpc('unlock_public_share', {
    p_token: token,
    p_password: password,
  });
  if (error) {
    const rpcMissing =
      error.code === 'PGRST202' ||
      error.code === '42883' ||
      error.message.toLowerCase().includes('could not find the function');
    if (rpcMissing) {
      throw new Error('SHARE_UNLOCK_SCHEMA_MISSING');
    }
    handleDbError(error, OperationType.GET, 'unlock_public_share');
  }
  const row = Array.isArray(data) ? data[0] : data;
  return row ? mapPublicShare(row) : null;
}

export async function fetchNotices(companyId: string): Promise<Notice[]> {
  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .eq('company_id', companyId)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) handleDbError(error, OperationType.LIST, 'notices');
  return (data ?? []).map(mapNotice);
}

export async function createNotice(
  companyId: string,
  payload: Omit<Notice, 'createdAt'>,
): Promise<void> {
  const { error } = await supabase.from('notices').insert({
    company_id: companyId,
    id: payload.id,
    title: payload.title.trim().slice(0, 200),
    body: payload.body.trim().slice(0, 4000),
    is_pinned: payload.isPinned,
    target_department_id: payload.targetDepartmentId ?? '',
    created_by: payload.createdBy,
    created_by_name: payload.createdByName,
  });
  if (error) handleDbError(error, OperationType.CREATE, 'notices');
}

export async function updateNoticePin(companyId: string, id: string, isPinned: boolean): Promise<void> {
  const { error } = await supabase
    .from('notices')
    .update({ is_pinned: isPinned })
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.UPDATE, 'notices');
}

export async function deleteNotice(companyId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('notices')
    .delete()
    .eq('company_id', companyId)
    .eq('id', id);
  if (error) handleDbError(error, OperationType.DELETE, 'notices');
}

export async function fetchNotifications(companyId: string, uid: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('company_id', companyId)
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) handleDbError(error, OperationType.LIST, 'notifications');
  return (data ?? []).map(mapNotification);
}

export async function markNotificationsRead(companyId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('company_id', companyId)
    .in('id', ids);
  if (error) console.warn('Mark read failed:', error.message);
}

export async function clearNotifications(companyId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('company_id', companyId)
    .in('id', ids);
  if (error) console.warn('Clear notifications failed:', error.message);
}

export async function createNotification(
  companyId: string,
  payload: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    linkView?: ViewId;
    emailQueued?: boolean;
  },
): Promise<void> {
  if (!payload.userId) return;
  const { error } = await supabase.from('notifications').insert({
    company_id: companyId,
    id: safeId('ntf'),
    user_id: payload.userId,
    type: payload.type,
    title: payload.title.slice(0, 200),
    message: payload.message.slice(0, 600),
    link_view: payload.linkView ?? '',
    is_read: false,
    email_queued: Boolean(payload.emailQueued),
  });
  if (error) console.warn('Notification create failed:', error.message);
}

export async function seedStarterWorkspace(
  companyId: string,
  companyName: string,
  profile: UserProfile,
): Promise<void> {
  const today = getDhakaDateStr();
  const addDays = (days: number) => {
    const d = new Date(`${today}T06:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return getDhakaDateStr(d);
  };

  const { error: deptErr } = await supabase.from('company_departments').upsert([
    { company_id: companyId, id: 'dept_product', name: 'Product & Tech', name_bn: 'Product & Tech', manager_uid: profile.uid },
    { company_id: companyId, id: 'dept_marketing', name: 'Marketing & Content', name_bn: 'Marketing & Content', manager_uid: profile.uid },
    { company_id: companyId, id: 'dept_ops', name: 'Operations & HR', name_bn: 'Operations & HR', manager_uid: profile.uid },
  ]);
  if (deptErr) handleDbError(deptErr, OperationType.WRITE, 'company_departments');

  const { error: taskErr } = await supabase.from('company_tasks').upsert([
    {
      company_id: companyId,
      id: 'task_welcome_1',
      title: `Set up quarterly goals for ${companyName}`,
      description: 'Review department objectives and assign deadlines for the upcoming quarter.',
      status: 'in_progress',
      priority: 'high',
      deadline: addDays(2),
      department_id: 'dept_product',
      assignee_ids: [profile.uid],
      links: [],
      attachments: [],
      created_by: profile.uid,
    },
    {
      company_id: companyId,
      id: 'task_welcome_2',
      title: 'Prepare weekly social media brief',
      description: 'Draft captions and schedule upcoming posts across Facebook and YouTube.',
      status: 'todo',
      priority: 'medium',
      deadline: addDays(4),
      department_id: 'dept_marketing',
      assignee_ids: [profile.uid],
      links: [],
      attachments: [],
      created_by: profile.uid,
    },
  ]);
  if (taskErr) handleDbError(taskErr, OperationType.WRITE, 'company_tasks');

  const { error: cntErr } = await supabase.from('content_items').upsert([
    {
      company_id: companyId,
      id: 'cnt_welcome_1',
      title: 'Brand Launch Reel',
      caption: 'Introducing our organized team workflow.',
      platform: 'facebook',
      media_url: '',
      publish_date: addDays(1),
      publish_time: '19:30',
      status: 'draft',
      assignee_id: profile.uid,
      assignee_name: profile.fullName,
      department_id: 'dept_marketing',
      created_by: profile.uid,
    },
    {
      company_id: companyId,
      id: 'cnt_welcome_2',
      title: 'Team Walkthrough Video',
      caption: 'Quick overview of daily attendance, leave requests, and tasks.',
      platform: 'youtube',
      media_url: '',
      publish_date: addDays(3),
      publish_time: '18:00',
      status: 'idea',
      assignee_id: profile.uid,
      assignee_name: profile.fullName,
      department_id: 'dept_marketing',
      created_by: profile.uid,
    },
  ]);
  if (cntErr) handleDbError(cntErr, OperationType.WRITE, 'content_items');

  const { error: ntcErr } = await supabase.from('notices').upsert({
    company_id: companyId,
    id: 'ntc_welcome_1',
    title: `Welcome to ${companyName}`,
    body: 'Daily attendance (Asia/Dhaka), leave requests, tasks, content calendar, and shared files are now ready for your team.',
    is_pinned: true,
    target_department_id: '',
    created_by: profile.uid,
    created_by_name: profile.fullName,
  });
  if (ntcErr) handleDbError(ntcErr, OperationType.WRITE, 'notices');

  const { error: holErr } = await supabase.from('company_holidays').upsert({
    company_id: companyId,
    id: 'hol_newyear',
    title: 'New Year Holiday',
    date: `${today.slice(0, 4)}-04-14`,
    type: 'public',
    created_by: profile.uid,
  });
  if (holErr) handleDbError(holErr, OperationType.WRITE, 'company_holidays');
}

export async function fetchAppBranding(): Promise<AppBranding | null> {
  const { data, error } = await supabase
    .from('app_branding')
    .select('*')
    .eq('id', 'main')
    .maybeSingle();
  if (error) {
    console.warn('Branding fetch skipped:', error.message);
    return null;
  }
  if (!data) return null;
  return {
    ownerUid: data.owner_uid ?? '',
    siteTitle: data.site_title ?? '',
    brandNameBn: data.brand_name_bn ?? '',
    brandNameEn: data.brand_name_en ?? '',
    logoDataUrl: data.logo_data_url ?? '',
    logoUrl: data.logo_url ?? '',
    faviconDataUrl: data.favicon_data_url ?? '',
    faviconUrl: data.favicon_url ?? '',
    updatedAt: data.updated_at,
  };
}

export async function saveAppBranding(payload: {
  ownerUid: string;
  siteTitle?: string;
  brandNameBn: string;
  brandNameEn: string;
  logoDataUrl: string;
  logoUrl: string;
  faviconDataUrl?: string;
  faviconUrl?: string;
}): Promise<AppBranding> {
  const basePayload = {
    id: 'main',
    owner_uid: payload.ownerUid,
    brand_name_bn: payload.brandNameBn.trim().slice(0, 80),
    brand_name_en: payload.brandNameEn.trim().slice(0, 80),
    logo_data_url: payload.logoDataUrl.trim().slice(0, 250000),
    logo_url: payload.logoUrl.trim().slice(0, 500),
    updated_at: new Date().toISOString(),
  };
  const siteTitle = (payload.siteTitle ?? '').trim().slice(0, 120);
  const faviconDataUrl = (payload.faviconDataUrl ?? '').trim().slice(0, 120000);
  const faviconUrl = (payload.faviconUrl ?? '').trim().slice(0, 500);

  const { error } = await supabase.from('app_branding').upsert({
    ...basePayload,
    site_title: siteTitle,
    favicon_data_url: faviconDataUrl,
    favicon_url: faviconUrl,
  });

  if (error) {
    const errLower = error.message.toLowerCase();
    const missingSiteTitle =
      (error.code === '42703' || error.code === 'PGRST204') && errLower.includes('site_title');
    const missingFaviconColumn =
      error.code === '42703' ||
      error.code === 'PGRST204' ||
      errLower.includes('favicon_');

    if (missingSiteTitle) {
      const { error: retryErr } = await supabase.from('app_branding').upsert({
        ...basePayload,
        favicon_data_url: faviconDataUrl,
        favicon_url: faviconUrl,
      });
      if (retryErr) handleDbError(retryErr, OperationType.WRITE, 'app_branding/main');
      if (siteTitle) {
        throw new Error('SITE_TITLE_SCHEMA_MISSING');
      }
    } else if (missingFaviconColumn) {
      if (faviconDataUrl || faviconUrl) {
        const { error: fallbackErr } = await supabase.from('app_branding').upsert(basePayload);
        if (fallbackErr) handleDbError(fallbackErr, OperationType.WRITE, 'app_branding/main');
        throw new Error('FAVICON_SCHEMA_MISSING');
      }
      const { error: fallbackErr } = await supabase.from('app_branding').upsert(basePayload);
      if (fallbackErr) handleDbError(fallbackErr, OperationType.WRITE, 'app_branding/main');
    } else {
      handleDbError(error, OperationType.WRITE, 'app_branding/main');
    }
  }

  return {
    ownerUid: basePayload.owner_uid,
    siteTitle,
    brandNameBn: basePayload.brand_name_bn,
    brandNameEn: basePayload.brand_name_en,
    logoDataUrl: basePayload.logo_data_url,
    logoUrl: basePayload.logo_url,
    faviconDataUrl,
    faviconUrl,
  };
}

export async function fetchPlatformCompanies(): Promise<PlatformCompanySummary[]> {
  const { data, error } = await supabase.rpc('platform_list_companies');
  if (error) {
    if (
      error.code === 'PGRST202' ||
      error.code === '42883' ||
      error.message.toLowerCase().includes('could not find the function')
    ) {
      throw new Error('PLATFORM_SCHEMA_MISSING');
    }
    handleDbError(error, OperationType.LIST, 'platform_list_companies');
  }
  return ((data ?? []) as Row[]).map((r) => ({
    companyId: String(r.company_id ?? ''),
    name: String(r.name ?? ''),
    slug: String(r.slug ?? ''),
    industry: String(r.industry ?? ''),
    ownerUid: String(r.owner_uid ?? ''),
    ownerName: String(r.owner_name ?? 'Owner'),
    ownerEmail: String(r.owner_email ?? ''),
    ownerPhone: String(r.owner_phone ?? ''),
    isActive: r.is_active !== false,
    memberCount: Number(r.member_count ?? 0),
    activeMemberCount: Number(r.active_member_count ?? 0),
    taskCount: Number(r.task_count ?? 0),
    createdAt: r.created_at ? String(r.created_at) : undefined,
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  }));
}

export async function fetchPlatformOwners(): Promise<PlatformOwnerSummary[]> {
  const { data, error } = await supabase.rpc('platform_list_company_owners');
  if (error) {
    if (
      error.code === 'PGRST202' ||
      error.code === '42883' ||
      error.message.toLowerCase().includes('could not find the function')
    ) {
      throw new Error('PLATFORM_SCHEMA_MISSING');
    }
    handleDbError(error, OperationType.LIST, 'platform_list_company_owners');
  }
  return ((data ?? []) as Row[]).map((r) => ({
    ownerUid: String(r.owner_uid ?? ''),
    ownerName: String(r.owner_name ?? 'Owner'),
    ownerEmail: String(r.owner_email ?? ''),
    ownerPhone: String(r.owner_phone ?? ''),
    companyCount: Number(r.company_count ?? 0),
    activeCompanyCount: Number(r.active_company_count ?? 0),
    totalEmployees: Number(r.total_employees ?? 0),
    isActive: r.is_active !== false,
    lastSignInAt: r.last_sign_in_at ? String(r.last_sign_in_at) : null,
    createdAt: r.created_at ? String(r.created_at) : undefined,
  }));
}

export async function platformUpdateCompany(params: {
  companyId: string;
  name: string;
  slug: string;
  industry: string;
  isActive: boolean;
}): Promise<void> {
  const cleanSlug = slugifyCompany(params.slug || params.name);
  const { error } = await supabase.rpc('platform_update_company', {
    p_company_id: params.companyId,
    p_name: params.name.trim().slice(0, 120),
    p_slug: cleanSlug,
    p_industry: params.industry.trim().slice(0, 80),
    p_is_active: params.isActive,
  });
  if (error) {
    if (error.code === '23505' || error.message.includes('SLUG_TAKEN')) {
      throw new Error('SLUG_TAKEN');
    }
    if (error.message.includes('INVALID_COMPANY_SLUG')) {
      throw new Error('INVALID_COMPANY_SLUG');
    }
    handleDbError(error, OperationType.UPDATE, `companies/${params.companyId}`);
  }
}

export async function platformDeleteCompany(companyId: string): Promise<void> {
  const { error } = await supabase.rpc('platform_delete_company', {
    p_company_id: companyId,
  });
  if (error) {
    handleDbError(error, OperationType.DELETE, `companies/${companyId}`);
  }
}
