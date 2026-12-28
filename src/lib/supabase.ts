import { createClient } from '@supabase/supabase-js';
import fallbackConfig from '../../supabase-config.json';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || fallbackConfig.url;
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  fallbackConfig.publishableKey;

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

const PHONE_EMAIL_DOMAIN = 'phone.kajghor.app';

export function isPhoneAuthEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase().endsWith(`@${PHONE_EMAIL_DOMAIN}`);
}

export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('01')) {
    return `88${digits}`;
  }
  return digits;
}

export function formatAccountIdentifier(email?: string | null): string {
  const clean = (email ?? '').trim();
  if (!isPhoneAuthEmail(clean)) return clean;
  const digits = clean.split('@')[0].replace(/^p/, '');
  return digits ? `+${digits}` : clean;
}

export function parseLoginIdentifier(raw: string): {
  authEmail: string;
  isPhone: boolean;
  displayPhone: string;
} {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower)) {
      throw new Error('INVALID_EMAIL');
    }
    return { authEmail: lower, isPhone: false, displayPhone: '' };
  }
  const normalized = normalizePhoneNumber(trimmed);
  if (normalized.length < 8 || normalized.length > 15) {
    throw new Error('INVALID_PHONE');
  }
  return {
    authEmail: `p${normalized}@${PHONE_EMAIL_DOMAIN}`,
    isPhone: true,
    displayPhone: `+${normalized}`,
  };
}

export interface AppAuthUser {
  uid: string;
  email: string | null;
  phone?: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export function mapSupabaseUser(
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null,
): AppAuthUser | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  const metaPhone = typeof meta.phone === 'string' && meta.phone.trim() ? meta.phone.trim() : null;
  const phone = metaPhone || (isPhoneAuthEmail(user.email) ? formatAccountIdentifier(user.email) : null);
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    phone ||
    (user.email ? user.email.split('@')[0] : 'User');
  const avatar =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;
  return {
    uid: user.id,
    email: user.email ?? null,
    phone,
    displayName: fullName,
    photoURL: avatar,
  };
}

export async function signInWithIdentifier(identifier: string, password: string) {
  const parsed = parseLoginIdentifier(identifier);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.authEmail,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUpWithIdentifier(
  identifier: string,
  password: string,
  fullName: string,
) {
  const parsed = parseLoginIdentifier(identifier);
  const cleanName = fullName.trim() || (parsed.isPhone ? parsed.displayPhone : parsed.authEmail.split('@')[0]);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.authEmail,
    password,
    options: {
      data: {
        full_name: cleanName,
        ...(parsed.isPhone ? { phone: parsed.displayPhone } : {}),
      },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return { ...data, isPhone: parsed.isPhone };
}

export async function createEmployeeAuthAccount(
  identifier: string,
  password: string,
  fullName: string,
): Promise<{
  uid: string | null;
  authEmail: string;
  isPhone: boolean;
  displayPhone: string;
  alreadyExists: boolean;
}> {
  const parsed = parseLoginIdentifier(identifier);
  const cleanName = fullName.trim() || (parsed.isPhone ? parsed.displayPhone : parsed.authEmail.split('@')[0]);

  // Isolated non-persistent client so creating an employee account never logs out the current admin
  const tempClient = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'kajghor_isolated_signup',
    },
  });

  const { data, error } = await tempClient.auth.signUp({
    email: parsed.authEmail,
    password,
    options: {
      data: {
        full_name: cleanName,
        ...(parsed.isPhone ? { phone: parsed.displayPhone } : {}),
      },
      emailRedirectTo: window.location.origin,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('user already registered') || msg.includes('already exists')) {
      return {
        uid: null,
        authEmail: parsed.authEmail,
        isPhone: parsed.isPhone,
        displayPhone: parsed.displayPhone,
        alreadyExists: true,
      };
    }
    throw error;
  }

  // Supabase returns empty identities array when email already exists with Confirm Email enabled
  const identities = data.user?.identities;
  const alreadyExists = Array.isArray(identities) && identities.length === 0;
  return {
    uid: alreadyExists ? null : (data.user?.id ?? null),
    authEmail: parsed.authEmail,
    isPhone: parsed.isPhone,
    displayPhone: parsed.displayPhone,
    alreadyExists,
  };
}

export function generateStrongPassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$';
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < arr.length; i += 1) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

export async function logOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function changeOwnPassword(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) throw new Error('MISSING_EMAIL');
  if (newPassword.length < 8 || newPassword.length > 128) {
    throw new Error('WEAK_PASSWORD');
  }

  // Re-verify current password on an isolated client so wrong attempts never disrupt the active session
  const verifyClient = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'kajghor_isolated_reauth',
    },
  });

  const { error: reauthErr } = await verifyClient.auth.signInWithPassword({
    email: cleanEmail,
    password: currentPassword,
  });
  if (reauthErr) {
    throw new Error('WRONG_CURRENT_PASSWORD');
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (updateErr) throw updateErr;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function isPermissionDeniedError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? '');
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  return code === '42501' || msg.toLowerCase().includes('permission denied');
}

export function safeHttpUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

const UNSAFE_DATA_URL_PREFIXES = [
  'data:text/html',
  'data:application/xhtml',
  'data:image/svg+xml',
  'data:text/javascript',
  'data:application/javascript',
];

export function safeDownloadDataUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '#';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:')) {
    if (UNSAFE_DATA_URL_PREFIXES.some((p) => lower.startsWith(p))) {
      return '#';
    }
    return trimmed;
  }
  return safeHttpUrl(trimmed);
}

export function handleDbError(
  error: unknown,
  operationType: OperationType,
  path: string,
): never {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);
  console.error(`Supabase ${operationType} error on ${path}:`, message);
  throw new Error(message);
}

export function safeId(prefix = 'id'): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${raw.slice(0, 24)}`;
}

export function encodeEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

export function randomToken(length = 28): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  let out = '';
  for (let i = 0; i < arr.length; i += 1) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

export async function hashSharePassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}::${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
