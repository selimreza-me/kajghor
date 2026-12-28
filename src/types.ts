export type UserRole = 'admin' | 'manager' | 'employee';
export type LangCode = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';

export type ViewId =
  | 'dashboard'
  | 'todos'
  | 'tasks'
  | 'content'
  | 'attendance'
  | 'files'
  | 'employees'
  | 'notices'
  | 'reports'
  | 'settings';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TodoPriority = 'low' | 'medium' | 'high';
export type TodoRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export type ContentPlatform = 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'website';
export type ContentStatus = 'idea' | 'draft' | 'review' | 'approved' | 'published';

export type AttendanceStatus = 'present' | 'late' | 'half_day' | 'absent' | 'leave' | 'holiday';
export type LeaveType = 'casual' | 'sick' | 'annual' | 'unpaid';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export type ShareItemType = 'link' | 'note' | 'file';
export type ShareVisibility = 'all' | 'department' | 'users';
export type NotificationType = 'task' | 'mention' | 'leave' | 'content' | 'notice' | 'attendance';

export interface AppBranding {
  ownerUid: string;
  siteTitle?: string;
  brandNameBn: string;
  brandNameEn: string;
  logoDataUrl?: string;
  logoUrl?: string;
  faviconDataUrl?: string;
  faviconUrl?: string;
  updatedAt?: unknown;
}

export interface PlatformCompanySummary {
  companyId: string;
  name: string;
  slug: string;
  industry: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  isActive: boolean;
  memberCount: number;
  activeMemberCount: number;
  taskCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformOwnerSummary {
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  companyCount: number;
  activeCompanyCount: number;
  totalEmployees: number;
  isActive: boolean;
  lastSignInAt?: string | null;
  createdAt?: string;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  industry?: string;
  ownerUid: string;
  accentColor?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanySlugRecord {
  slug: string;
  companyId: string;
  name: string;
  industry?: string;
  ownerUid: string;
  isActive: boolean;
  createdAt?: unknown;
}

export interface UserCompanyMembership {
  companyId: string;
  companyName: string;
  slug: string;
  industry?: string;
  role: UserRole;
  designation?: string;
  isActive: boolean;
  isOwner?: boolean;
  joinedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  phone?: string;
  fullName: string;
  avatarUrl?: string;
  designation?: string;
  departmentId?: string;
  role: UserRole;
  joinDate?: string;
  isActive: boolean;
  annualLeaveQuota?: number;
  sickLeaveQuota?: number;
  casualLeaveQuota?: number;
  preferredLang?: LangCode;
  preferredTheme?: ThemeMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectoryMember {
  id: string;
  uid: string;
  fullName: string;
  avatarUrl?: string;
  designation?: string;
  departmentId?: string;
  role: UserRole;
  joinDate?: string;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface EmployeeInvite {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  designation?: string;
  departmentId?: string;
  role: UserRole;
  joinDate?: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface JoinCompanyResult {
  joinStatus: 'active' | 'disabled' | 'unauthorized';
  membership: UserCompanyMembership;
}

export interface Department {
  id: string;
  name: string;
  nameBn: string;
  managerUid?: string;
  createdAt?: unknown;
}

export interface CompanySettings {
  companyName: string;
  workStartTime: string;
  workEndTime: string;
  lateGraceMinutes: number;
  halfDayHours: number;
  weeklyOffDays: number[];
  timezone: string;
  requireLocationNote?: boolean;
  emailNotificationsEnabled?: boolean;
  updatedAt?: unknown;
}

export interface Holiday {
  id: string;
  title: string;
  date: string;
  type: 'public' | 'company';
  createdBy: string;
  createdAt?: unknown;
}

export interface TodoChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  userId: string;
  title: string;
  notes?: string;
  priority: TodoPriority;
  dueDate?: string;
  reminderAt?: string;
  recurrence: TodoRecurrence;
  checklist: TodoChecklistItem[];
  isCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskAttachment {
  name: string;
  url: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string;
  departmentId?: string;
  assigneeIds: string[];
  links?: string[];
  attachments?: TaskAttachment[];
  createdBy: string;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskComment {
  id: string;
  body: string;
  authorUid: string;
  authorName: string;
  mentions: string[];
  createdAt?: unknown;
}

export interface TaskActivity {
  id: string;
  action: string;
  details: string;
  actorUid: string;
  actorName: string;
  createdAt?: unknown;
}

export interface ContentItem {
  id: string;
  title: string;
  caption?: string;
  platform: ContentPlatform;
  mediaUrl?: string;
  publishDate: string;
  publishTime?: string;
  status: ContentStatus;
  assigneeId?: string;
  assigneeName?: string;
  departmentId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  departmentId?: string;
  workDate: string;
  checkInAt?: string;
  checkOutAt?: string;
  checkInLocation?: string;
  checkOutLocation?: string;
  status: AttendanceStatus;
  workMinutes: number;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  departmentId?: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewNote?: string;
  createdAt?: unknown;
  reviewedAt?: string;
}

export interface SharedFolder {
  id: string;
  name: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface SharedItem {
  id: string;
  folderId?: string;
  title: string;
  itemType: ShareItemType;
  urlOrContent?: string;
  fileName?: string;
  fileMime?: string;
  fileSize?: number;
  fileDataUrl?: string;
  tags: string[];
  visibility: ShareVisibility;
  departmentId?: string;
  allowedUserIds: string[];
  publicToken?: string;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicShare {
  id: string;
  companyId: string;
  itemId: string;
  title: string;
  itemType: ShareItemType;
  urlOrContent?: string;
  fileName?: string;
  fileMime?: string;
  fileDataUrl?: string;
  passwordHash?: string;
  salt?: string;
  requiresPassword?: boolean;
  isExpired?: boolean;
  expiresAt?: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  targetDepartmentId?: string;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkView?: ViewId | '';
  isRead: boolean;
  emailQueued: boolean;
  createdAt?: unknown;
}

export const GENERATED_ASSETS = {
  loginHero: '/src/assets/images/company_dashboard_charts_1798442864558.jpg',
  avatarAdmin: '/src/assets/images/avatar_admin_leader_1798433490547.jpg',
  avatarManager: '/src/assets/images/avatar_manager_female_1798433490749.jpg',
  avatarEmployee: '/src/assets/images/avatar_employee_dev_1798433489116.jpg',
} as const;
