-- KajGhor Multi-Company PostgreSQL Schema for Supabase
-- Run this entire script inside Supabase SQL Editor (safe to re-run / idempotent).

create extension if not exists pgcrypto with schema extensions;

-- 1. Core Tables

create table if not exists public.app_branding (
  id text primary key check (id = 'main'),
  owner_uid uuid not null,
  brand_name_bn text not null default '' check (char_length(brand_name_bn) <= 80),
  brand_name_en text not null default '' check (char_length(brand_name_en) <= 80),
  logo_data_url text not null default '' check (char_length(logo_data_url) <= 250000),
  logo_url text not null default '' check (char_length(logo_url) <= 500),
  favicon_data_url text not null default '' check (char_length(favicon_data_url) <= 120000),
  favicon_url text not null default '' check (char_length(favicon_url) <= 500),
  updated_at timestamptz not null default now()
);

-- Ensure favicon and site_title columns exist on older installations
alter table public.app_branding
  add column if not exists favicon_data_url text not null default '' check (char_length(favicon_data_url) <= 120000);
alter table public.app_branding
  add column if not exists favicon_url text not null default '' check (char_length(favicon_url) <= 500);
alter table public.app_branding
  add column if not exists site_title text not null default '' check (char_length(site_title) <= 120);

create table if not exists public.companies (
  id text primary key,
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9\-]{2,64}$'),
  industry text not null default '' check (char_length(industry) <= 80),
  owner_uid uuid not null,
  accent_color text not null default '#ea580c',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_members (
  company_id text not null references public.companies(id) on delete cascade,
  uid uuid not null,
  email text not null default '' check (char_length(email) <= 200),
  phone text not null default '' check (char_length(phone) <= 40),
  full_name text not null check (char_length(full_name) between 1 and 120),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  designation text not null default '' check (char_length(designation) <= 120),
  department_id text not null default '',
  role text not null default 'employee' check (role in ('admin', 'manager', 'employee')),
  join_date text not null default '',
  is_active boolean not null default true,
  annual_leave_quota integer not null default 14 check (annual_leave_quota between 0 and 365),
  sick_leave_quota integer not null default 10 check (sick_leave_quota between 0 and 365),
  casual_leave_quota integer not null default 10 check (casual_leave_quota between 0 and 365),
  preferred_lang text not null default 'bn' check (preferred_lang in ('bn', 'en')),
  preferred_theme text not null default 'light' check (preferred_theme in ('light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, uid)
);

create table if not exists public.company_directory (
  company_id text not null references public.companies(id) on delete cascade,
  uid uuid not null,
  full_name text not null check (char_length(full_name) between 1 and 120),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  designation text not null default '' check (char_length(designation) <= 120),
  department_id text not null default '',
  role text not null default 'employee' check (role in ('admin', 'manager', 'employee')),
  join_date text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (company_id, uid)
);

create table if not exists public.company_invites (
  company_id text not null references public.companies(id) on delete cascade,
  email_key text not null,
  email text not null check (char_length(email) <= 200),
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 40),
  designation text not null default '' check (char_length(designation) <= 120),
  department_id text not null default '',
  role text not null default 'employee' check (role in ('admin', 'manager', 'employee')),
  join_date text not null default '',
  is_active boolean not null default true,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (company_id, email_key)
);

create table if not exists public.company_departments (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  name text not null check (char_length(name) between 1 and 100),
  name_bn text not null check (char_length(name_bn) between 1 and 100),
  manager_uid uuid,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.company_settings (
  company_id text primary key references public.companies(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 1 and 120),
  work_start_time text not null default '09:30',
  work_end_time text not null default '18:00',
  late_grace_minutes integer not null default 15 check (late_grace_minutes between 0 and 240),
  half_day_hours numeric(4, 2) not null default 4.5 check (half_day_hours between 1 and 12),
  weekly_off_days integer[] not null default '{5,6}',
  timezone text not null default 'Asia/Dhaka',
  require_location_note boolean not null default false,
  email_notifications_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.company_holidays (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  title text not null check (char_length(title) between 1 and 120),
  date text not null,
  type text not null default 'public' check (type in ('public', 'company')),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.company_todos (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  user_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 2000),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date text not null default '',
  reminder_at text not null default '',
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  checklist jsonb not null default '[]'::jsonb,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.company_tasks (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  deadline text not null default '',
  department_id text not null default '',
  assignee_ids text[] not null default '{}',
  links text[] not null default '{}',
  attachments jsonb not null default '[]'::jsonb,
  created_by uuid not null,
  completed_at text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.task_comments (
  company_id text not null references public.companies(id) on delete cascade,
  task_id text not null,
  id text not null,
  body text not null check (char_length(body) between 1 and 2000),
  author_uid uuid not null,
  author_name text not null check (char_length(author_name) <= 120),
  mentions text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (company_id, task_id, id)
);

create table if not exists public.task_activities (
  company_id text not null references public.companies(id) on delete cascade,
  task_id text not null,
  id text not null,
  action text not null check (char_length(action) <= 80),
  details text not null check (char_length(details) <= 500),
  actor_uid uuid not null,
  actor_name text not null check (char_length(actor_name) <= 120),
  created_at timestamptz not null default now(),
  primary key (company_id, task_id, id)
);

create table if not exists public.content_items (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  title text not null check (char_length(title) between 1 and 200),
  caption text not null default '' check (char_length(caption) <= 3000),
  platform text not null check (platform in ('facebook', 'instagram', 'youtube', 'tiktok', 'website')),
  media_url text not null default '' check (char_length(media_url) <= 600),
  publish_date text not null,
  publish_time text not null default '',
  status text not null default 'idea' check (status in ('idea', 'draft', 'review', 'approved', 'published')),
  assignee_id text not null default '',
  assignee_name text not null default '',
  department_id text not null default '',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.attendance (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  user_id uuid not null,
  user_name text not null check (char_length(user_name) <= 120),
  department_id text not null default '',
  work_date text not null,
  check_in_at text not null default '',
  check_out_at text not null default '',
  check_in_location text not null default '' check (char_length(check_in_location) <= 200),
  check_out_location text not null default '' check (char_length(check_out_location) <= 200),
  status text not null check (status in ('present', 'late', 'half_day', 'absent', 'leave', 'holiday')),
  work_minutes integer not null default 0 check (work_minutes between 0 and 1440),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.leave_requests (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  user_id uuid not null,
  user_name text not null check (char_length(user_name) <= 120),
  department_id text not null default '',
  leave_type text not null check (leave_type in ('casual', 'sick', 'annual', 'unpaid')),
  start_date text not null,
  end_date text not null,
  total_days numeric(5, 1) not null check (total_days between 0.5 and 180),
  reason text not null check (char_length(reason) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by text not null default '',
  reviewed_by_name text not null default '',
  review_note text not null default '' check (char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  reviewed_at text not null default '',
  primary key (company_id, id)
);

create table if not exists public.shared_folders (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  name text not null check (char_length(name) between 1 and 100),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.shared_items (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  folder_id text not null default '',
  title text not null check (char_length(title) between 1 and 200),
  item_type text not null check (item_type in ('link', 'note', 'file')),
  url_or_content text not null default '' check (char_length(url_or_content) <= 5000),
  file_name text not null default '' check (char_length(file_name) <= 200),
  file_mime text not null default '' check (char_length(file_mime) <= 120),
  file_size integer not null default 0 check (file_size between 0 and 500000),
  file_data_url text not null default '' check (char_length(file_data_url) <= 350000),
  tags text[] not null default '{}',
  visibility text not null default 'all' check (visibility in ('all', 'department', 'users')),
  department_id text not null default '',
  allowed_user_ids text[] not null default '{}',
  public_token text not null default '',
  created_by uuid not null,
  created_by_name text not null check (char_length(created_by_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.public_shares (
  token text primary key,
  company_id text not null references public.companies(id) on delete cascade,
  item_id text not null,
  title text not null check (char_length(title) between 1 and 200),
  item_type text not null check (item_type in ('link', 'note', 'file')),
  url_or_content text not null default '' check (char_length(url_or_content) <= 5000),
  file_name text not null default '' check (char_length(file_name) <= 200),
  file_mime text not null default '' check (char_length(file_mime) <= 120),
  file_data_url text not null default '' check (char_length(file_data_url) <= 350000),
  password_hash text not null default '',
  salt text not null default '',
  expires_at text not null default '',
  is_active boolean not null default true,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notices (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) between 1 and 4000),
  is_pinned boolean not null default false,
  target_department_id text not null default '',
  created_by uuid not null,
  created_by_name text not null check (char_length(created_by_name) <= 120),
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.notifications (
  company_id text not null references public.companies(id) on delete cascade,
  id text not null,
  user_id uuid not null,
  type text not null check (type in ('task', 'mention', 'leave', 'content', 'notice', 'attendance')),
  title text not null check (char_length(title) between 1 and 200),
  message text not null check (char_length(message) <= 600),
  link_view text not null default '',
  is_read boolean not null default false,
  email_queued boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

-- Indexes for fast tenant queries
create index if not exists idx_company_members_uid on public.company_members (uid);
create index if not exists idx_company_tasks_company on public.company_tasks (company_id);
create index if not exists idx_attendance_company_date on public.attendance (company_id, work_date);
create index if not exists idx_notifications_user on public.notifications (company_id, user_id);
create index if not exists idx_content_company_date on public.content_items (company_id, publish_date);
create index if not exists idx_public_shares_item on public.public_shares (company_id, item_id);

-- 2. Security Helper Functions (SECURITY DEFINER to avoid RLS recursion)

create or replace function public.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and exists (
      select 1 from auth.users u
      where u.id = auth.uid()
        and lower(coalesce(u.email, '')) = 'selimreza.dev@gmail.com'
        and u.email_confirmed_at is not null
    );
$$;

create or replace function public.is_company_owner(cid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.companies
    where id = cid and owner_uid = auth.uid()
  );
$$;

create or replace function public.is_company_admin(cid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_owner() or public.is_company_owner(cid) or exists (
    select 1 from public.company_members
    where company_id = cid and uid = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.is_company_manager_or_admin(cid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_company_admin(cid) or exists (
    select 1 from public.company_members
    where company_id = cid and uid = auth.uid() and role = 'manager' and is_active = true
  );
$$;

create or replace function public.is_company_member(cid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_owner() or public.is_company_owner(cid) or exists (
    select 1 from public.company_members
    where company_id = cid and uid = auth.uid() and is_active = true
  );
$$;

create or replace function public.my_department_id(cid text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select department_id from public.company_members where company_id = cid and uid = auth.uid() limit 1),
    ''
  );
$$;

-- Safe public slug lookup RPC (exposes only non-PII company title & active state for ?company=slug)
create or replace function public.resolve_company_by_slug(p_slug text)
returns table (
  company_id text,
  slug text,
  name text,
  industry text,
  owner_uid uuid,
  is_active boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select id, slug, name, industry, owner_uid, is_active
  from public.companies
  where slug = lower(trim(p_slug)) and is_active = true
  limit 1;
$$;

-- Safe invite lookup RPC for current signed-in user email
create or replace function public.get_my_invite(p_company_id text)
returns table (
  full_name text,
  phone text,
  designation text,
  department_id text,
  role text,
  join_date text,
  is_active boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select full_name, phone, designation, department_id, role, join_date, is_active
  from public.company_invites
  where company_id = p_company_id
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

-- Safe public share metadata lookup by exact token
-- Never exposes password_hash, salt, or protected/expired payloads to callers.
drop function if exists public.get_public_share(text);
create or replace function public.get_public_share(p_token text)
returns table (
  token text,
  company_id text,
  item_id text,
  title text,
  item_type text,
  url_or_content text,
  file_name text,
  file_mime text,
  file_data_url text,
  requires_password boolean,
  is_expired boolean,
  expires_at text,
  is_active boolean,
  created_by uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    ps.token,
    ''::text as company_id,
    ''::text as item_id,
    ps.title,
    ps.item_type,
    case
      when ps.is_active
        and (ps.expires_at = '' or ps.expires_at::timestamptz >= now())
        and ps.password_hash = ''
      then ps.url_or_content
      else ''::text
    end as url_or_content,
    case
      when ps.is_active
        and (ps.expires_at = '' or ps.expires_at::timestamptz >= now())
        and ps.password_hash = ''
      then ps.file_name
      else ''::text
    end as file_name,
    case
      when ps.is_active
        and (ps.expires_at = '' or ps.expires_at::timestamptz >= now())
        and ps.password_hash = ''
      then ps.file_mime
      else ''::text
    end as file_mime,
    case
      when ps.is_active
        and (ps.expires_at = '' or ps.expires_at::timestamptz >= now())
        and ps.password_hash = ''
      then ps.file_data_url
      else ''::text
    end as file_data_url,
    (ps.password_hash <> '') as requires_password,
    (ps.expires_at <> '' and ps.expires_at::timestamptz < now()) as is_expired,
    ps.expires_at,
    ps.is_active,
    null::uuid as created_by,
    ps.created_at
  from public.public_shares ps
  where ps.token = p_token
  limit 1;
$$;

-- Server-side password verification for protected public shares
create or replace function public.unlock_public_share(p_token text, p_password text)
returns table (
  token text,
  company_id text,
  item_id text,
  title text,
  item_type text,
  url_or_content text,
  file_name text,
  file_mime text,
  file_data_url text,
  requires_password boolean,
  is_expired boolean,
  expires_at text,
  is_active boolean,
  created_by uuid,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_share record;
  v_expected text;
begin
  select *
  into v_share
  from public.public_shares ps
  where ps.token = p_token
    and ps.is_active = true
  limit 1;

  if not found then
    return;
  end if;

  if v_share.expires_at <> '' and v_share.expires_at::timestamptz < now() then
    return;
  end if;

  if v_share.password_hash <> '' then
    v_expected := encode(
      extensions.digest(convert_to(coalesce(v_share.salt, '') || '::' || coalesce(p_password, ''), 'UTF8'), 'sha256'),
      'hex'
    );
    if v_expected <> lower(v_share.password_hash) then
      return;
    end if;
  end if;

  return query
  select
    v_share.token,
    ''::text,
    ''::text,
    v_share.title,
    v_share.item_type,
    v_share.url_or_content,
    v_share.file_name,
    v_share.file_mime,
    v_share.file_data_url,
    false,
    false,
    v_share.expires_at,
    v_share.is_active,
    null::uuid,
    v_share.created_at;
end;
$$;

-- Atomic company creation RPC (prevents partial rows across companies/members/directory/settings)
create or replace function public.create_company_workspace(
  p_company_id text,
  p_name text,
  p_slug text,
  p_industry text default '',
  p_full_name text default 'Owner',
  p_email text default '',
  p_phone text default '',
  p_avatar_url text default '',
  p_join_date text default ''
)
returns table (
  company_id text,
  company_name text,
  slug text,
  industry text,
  role text,
  designation text,
  is_active boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := left(trim(coalesce(p_name, '')), 120);
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_industry text := left(trim(coalesce(p_industry, '')), 80);
  v_full_name text := left(coalesce(nullif(trim(p_full_name), ''), 'Owner'), 120);
  v_email text := left(lower(trim(coalesce(p_email, ''))), 200);
  v_phone text := left(trim(coalesce(p_phone, '')), 40);
  v_avatar text := left(trim(coalesce(p_avatar_url, '')), 500);
  v_join text := coalesce(nullif(trim(p_join_date), ''), to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD'));
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  if v_name = '' or v_slug !~ '^[a-z0-9\-]{2,64}$'
     or v_slug = any(array['assets', 'src', 'api', 'share', 'public', 'index', 'owner', 'admin', 'superadmin', 'login', 'logout', 'signup', 'settings', 'dashboard']) then
    raise exception 'INVALID_COMPANY_SLUG' using errcode = '22023';
  end if;

  if exists (select 1 from public.companies c where c.slug = v_slug) then
    raise exception 'SLUG_TAKEN' using errcode = '23505';
  end if;

  insert into public.companies (id, name, slug, industry, owner_uid, accent_color, is_active)
  values (p_company_id, v_name, v_slug, v_industry, v_uid, '#ea580c', true);

  insert into public.company_members (
    company_id, uid, email, phone, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    p_company_id, v_uid, v_email, v_phone, v_full_name, v_avatar, 'Owner', '', 'admin', v_join, true
  );

  insert into public.company_directory (
    company_id, uid, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    p_company_id, v_uid, v_full_name, v_avatar, 'Owner', '', 'admin', v_join, true
  );

  insert into public.company_settings (
    company_id, company_name, work_start_time, work_end_time, late_grace_minutes, half_day_hours,
    weekly_off_days, timezone, require_location_note, email_notifications_enabled
  ) values (
    p_company_id, v_name, '09:30', '18:00', 15, 4.5, '{5,6}', 'Asia/Dhaka', false, true
  );

  return query
  select p_company_id, v_name, v_slug, v_industry, 'admin'::text, 'Owner'::text, true;
end;
$$;

-- Safe company join RPC (honors pre-registered invites; uninvited users require admin approval)
create or replace function public.join_company_by_slug(
  p_slug text,
  p_full_name text default '',
  p_email text default '',
  p_phone text default '',
  p_avatar_url text default '',
  p_join_date text default ''
)
returns table (
  company_id text,
  company_name text,
  slug text,
  industry text,
  role text,
  designation text,
  is_active boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_jwt_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_company record;
  v_invite record;
  v_member record;
  v_role text;
  v_desig text;
  v_dept text;
  v_full_name text;
  v_email text;
  v_phone text;
  v_join text;
  v_active boolean;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  select c.id, c.name, c.slug, c.industry, c.owner_uid, c.is_active
  into v_company
  from public.companies c
  where c.slug = lower(trim(coalesce(p_slug, ''))) and c.is_active = true
  limit 1;

  if not found then
    raise exception 'COMPANY_NOT_FOUND' using errcode = 'P0002';
  end if;

  select m.role, m.designation, m.is_active
  into v_member
  from public.company_members m
  where m.company_id = v_company.id and m.uid = v_uid
  limit 1;

  if found then
    return query
    select v_company.id, v_company.name, v_company.slug, v_company.industry,
           v_member.role, v_member.designation, (v_member.is_active and v_company.is_active);
    return;
  end if;

  if v_jwt_email <> '' then
    select inv.full_name, inv.phone, inv.designation, inv.department_id, inv.role, inv.join_date, inv.is_active
    into v_invite
    from public.company_invites inv
    where inv.company_id = v_company.id and lower(inv.email) = v_jwt_email
    limit 1;
  end if;

  -- Only owner or admin-added (invited) users can enter
  if v_company.owner_uid <> v_uid and v_invite.role is null then
    raise exception 'NOT_AUTHORIZED' using errcode = '42501';
  end if;

  v_email := left(case when v_jwt_email like '%@phone.kajghor.app' then '' else coalesce(nullif(v_jwt_email, ''), lower(trim(coalesce(p_email, '')))) end, 200);
  v_phone := left(coalesce(nullif(trim(coalesce(v_invite.phone, '')), ''), trim(coalesce(p_phone, ''))), 40);
  v_full_name := left(coalesce(nullif(trim(coalesce(v_invite.full_name, '')), ''), nullif(trim(coalesce(p_full_name, '')), ''), 'Team Member'), 120);
  v_desig := left(coalesce(nullif(trim(coalesce(v_invite.designation, '')), ''), case when v_company.owner_uid = v_uid then 'Owner' else 'Team Member' end), 120);
  v_dept := coalesce(v_invite.department_id, '');
  v_join := coalesce(nullif(trim(coalesce(v_invite.join_date, '')), ''), nullif(trim(coalesce(p_join_date, '')), ''), to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD'));
  v_role := case
    when v_company.owner_uid = v_uid then 'admin'
    when v_invite.role in ('admin', 'manager', 'employee') then v_invite.role
    else 'employee'
  end;
  v_active := case when v_invite.is_active is not null then v_invite.is_active else true end;

  insert into public.company_members (
    company_id, uid, email, phone, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    v_company.id, v_uid, v_email, v_phone, v_full_name, left(trim(coalesce(p_avatar_url, '')), 500), v_desig, v_dept, v_role, v_join, v_active
  );

  insert into public.company_directory (
    company_id, uid, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    v_company.id, v_uid, v_full_name, left(trim(coalesce(p_avatar_url, '')), 500), v_desig, v_dept, v_role, v_join, v_active
  )
  on conflict (company_id, uid) do update set
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url,
    designation = excluded.designation,
    department_id = excluded.department_id,
    role = excluded.role,
    join_date = excluded.join_date,
    is_active = excluded.is_active,
    updated_at = now();

  return query
  select v_company.id, v_company.name, v_company.slug, v_company.industry, v_role, v_desig, v_active;
end;
$$;

-- Authorization-checked company join RPC (only owner, existing member, or admin-invited employee may enter)
create or replace function public.request_or_join_company_by_slug(
  p_slug text,
  p_full_name text default '',
  p_email text default '',
  p_phone text default '',
  p_avatar_url text default '',
  p_join_date text default ''
)
returns table (
  join_status text,
  company_id text,
  company_name text,
  slug text,
  industry text,
  role text,
  designation text,
  is_active boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_jwt_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_company record;
  v_invite record;
  v_member record;
  v_role text;
  v_desig text;
  v_dept text;
  v_full_name text;
  v_email text;
  v_phone text;
  v_join text;
  v_active boolean;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;

  select c.id, c.name, c.slug, c.industry, c.owner_uid, c.is_active
  into v_company
  from public.companies c
  where c.slug = lower(trim(coalesce(p_slug, ''))) and c.is_active = true
  limit 1;

  if not found then
    raise exception 'COMPANY_NOT_FOUND' using errcode = 'P0002';
  end if;

  select m.role, m.designation, m.is_active
  into v_member
  from public.company_members m
  where m.company_id = v_company.id and m.uid = v_uid
  limit 1;

  if found then
    return query
    select
      case when (v_member.is_active and v_company.is_active) then 'active'::text else 'disabled'::text end,
      v_company.id, v_company.name, v_company.slug, v_company.industry,
      v_member.role, v_member.designation, (v_member.is_active and v_company.is_active);
    return;
  end if;

  if v_jwt_email <> '' then
    select inv.full_name, inv.phone, inv.designation, inv.department_id, inv.role, inv.join_date, inv.is_active
    into v_invite
    from public.company_invites inv
    where inv.company_id = v_company.id and lower(inv.email) = v_jwt_email
    limit 1;
  end if;

  if v_company.owner_uid = v_uid or v_invite.role is not null then
    v_email := left(case when v_jwt_email like '%@phone.kajghor.app' then '' else coalesce(nullif(v_jwt_email, ''), lower(trim(coalesce(p_email, '')))) end, 200);
    v_phone := left(coalesce(nullif(trim(coalesce(v_invite.phone, '')), ''), trim(coalesce(p_phone, ''))), 40);
    v_full_name := left(coalesce(nullif(trim(coalesce(v_invite.full_name, '')), ''), nullif(trim(coalesce(p_full_name, '')), ''), 'Team Member'), 120);
    v_desig := left(coalesce(nullif(trim(coalesce(v_invite.designation, '')), ''), case when v_company.owner_uid = v_uid then 'Owner' else 'Team Member' end), 120);
    v_dept := coalesce(v_invite.department_id, '');
    v_join := coalesce(nullif(trim(coalesce(v_invite.join_date, '')), ''), nullif(trim(coalesce(p_join_date, '')), ''), to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD'));
    v_role := case
      when v_company.owner_uid = v_uid then 'admin'
      when v_invite.role in ('admin', 'manager', 'employee') then v_invite.role
      else 'employee'
    end;
    v_active := case when v_invite.is_active is not null then v_invite.is_active else true end;

    insert into public.company_members (
      company_id, uid, email, phone, full_name, avatar_url, designation, department_id, role, join_date, is_active
    ) values (
      v_company.id, v_uid, coalesce(nullif(v_email, ''), v_jwt_email), v_phone, v_full_name, left(trim(coalesce(p_avatar_url, '')), 500), v_desig, v_dept, v_role, v_join, v_active
    );

    insert into public.company_directory (
      company_id, uid, full_name, avatar_url, designation, department_id, role, join_date, is_active
    ) values (
      v_company.id, v_uid, v_full_name, left(trim(coalesce(p_avatar_url, '')), 500), v_desig, v_dept, v_role, v_join, v_active
    )
    on conflict (company_id, uid) do update set
      full_name = excluded.full_name,
      avatar_url = excluded.avatar_url,
      designation = excluded.designation,
      department_id = excluded.department_id,
      role = excluded.role,
      join_date = excluded.join_date,
      is_active = excluded.is_active,
      updated_at = now();

    -- Clean up consumed invite
    if v_jwt_email <> '' then
      delete from public.company_invites where company_id = v_company.id and lower(email) = v_jwt_email;
    end if;

    return query
    select
      case when v_active then 'active'::text else 'disabled'::text end,
      v_company.id, v_company.name, v_company.slug, v_company.industry, v_role, v_desig, v_active;
    return;
  end if;

  -- Unauthorized: user was not added/invited by a company admin
  return query
  select 'unauthorized'::text, v_company.id, v_company.name, v_company.slug, v_company.industry, 'employee'::text, ''::text, false;
end;
$$;

-- Admin activates a freshly created Supabase Auth employee account (no plaintext password stored)
create or replace function public.admin_activate_created_member(
  p_company_id text,
  p_uid uuid,
  p_email text,
  p_phone text default '',
  p_full_name text default '',
  p_designation text default '',
  p_department_id text default '',
  p_role text default 'employee',
  p_join_date text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := left(lower(trim(coalesce(p_email, ''))), 200);
  v_phone text := left(trim(coalesce(p_phone, '')), 40);
  v_full_name text := left(coalesce(nullif(trim(p_full_name), ''), 'Team Member'), 120);
  v_desig text := left(trim(coalesce(p_designation, '')), 120);
  v_dept text := coalesce(p_department_id, '');
  v_role text := case when p_role in ('admin', 'manager', 'employee') then p_role else 'employee' end;
  v_join text := coalesce(nullif(trim(coalesce(p_join_date, '')), ''), to_char(now() at time zone 'Asia/Dhaka', 'YYYY-MM-DD'));
  v_auth_user record;
begin
  if auth.uid() is null or not public.is_company_admin(p_company_id) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  -- Only allow auto-confirming/activating a freshly created auth user matching the requested email
  select u.id, u.email, u.created_at
  into v_auth_user
  from auth.users u
  where u.id = p_uid and lower(coalesce(u.email, '')) = v_email
  limit 1;

  if not found then
    raise exception 'AUTH_USER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.company_members m2
    where m2.uid = p_uid and m2.company_id <> p_company_id
  ) or exists (
    select 1 from public.companies c2
    where c2.owner_uid = p_uid and c2.id <> p_company_id
  ) then
    raise exception 'EXISTING_ACCOUNT_REQUIRES_INVITE' using errcode = '42501';
  end if;

  if v_auth_user.created_at > now() - interval '15 minutes' then
    update auth.users
      set email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now()
      where id = p_uid;
  else
    raise exception 'EXISTING_ACCOUNT_REQUIRES_INVITE' using errcode = '42501';
  end if;

  insert into public.company_members (
    company_id, uid, email, phone, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    p_company_id, p_uid, v_email, v_phone, v_full_name, '', v_desig, v_dept, v_role, v_join, true
  )
  on conflict (company_id, uid) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    designation = excluded.designation,
    department_id = excluded.department_id,
    role = excluded.role,
    join_date = excluded.join_date,
    is_active = true,
    updated_at = now();

  insert into public.company_directory (
    company_id, uid, full_name, avatar_url, designation, department_id, role, join_date, is_active
  ) values (
    p_company_id, p_uid, v_full_name, '', v_desig, v_dept, v_role, v_join, true
  )
  on conflict (company_id, uid) do update set
    full_name = excluded.full_name,
    designation = excluded.designation,
    department_id = excluded.department_id,
    role = excluded.role,
    join_date = excluded.join_date,
    is_active = true,
    updated_at = now();

  delete from public.company_invites where company_id = p_company_id and lower(email) = v_email;
end;
$$;

-- Admin sets a new bcrypt-hashed password for a single-company non-owner employee
create or replace function public.admin_reset_member_password(
  p_company_id text,
  p_target_uid uuid,
  p_new_password text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if auth.uid() is null or not public.is_company_admin(p_company_id) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  if char_length(coalesce(p_new_password, '')) < 6 or char_length(p_new_password) > 128 then
    raise exception 'INVALID_PASSWORD' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.company_members m
    where m.company_id = p_company_id and m.uid = p_target_uid
  ) then
    raise exception 'MEMBER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.companies c
    where c.id = p_company_id and c.owner_uid = p_target_uid
  ) then
    raise exception 'CANNOT_RESET_OWNER' using errcode = '42501';
  end if;

  -- Cross-tenant safety: prevent resetting passwords for users who belong to another company
  if exists (
    select 1 from public.company_members m2
    where m2.uid = p_target_uid and m2.company_id <> p_company_id
  ) or exists (
    select 1 from public.companies c2
    where c2.owner_uid = p_target_uid and c2.id <> p_company_id
  ) then
    raise exception 'MULTI_COMPANY_USER' using errcode = '42501';
  end if;

  update auth.users
    set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = p_target_uid;
end;
$$;

-- Clean up deprecated join request RPCs if they exist from an earlier deployment
drop function if exists public.submit_company_join_request(text, text, text, text, text, text);
drop function if exists public.approve_company_join_request(text, text, text, text, text);
drop function if exists public.reject_company_join_request(text, text);

-- 3. Anti-Escalation Triggers (prevent non-admins from changing role/status/department)

create or replace function public.protect_company_member_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow privileged SQL editor / service_role calls when auth.uid() is null
  if auth.uid() is null or public.is_company_admin(old.company_id) then
    return new;
  end if;

  if new.company_id is distinct from old.company_id
     or new.uid is distinct from old.uid
     or new.email is distinct from old.email
     or new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.department_id is distinct from old.department_id
     or new.designation is distinct from old.designation
     or new.join_date is distinct from old.join_date
     or new.annual_leave_quota is distinct from old.annual_leave_quota
     or new.sick_leave_quota is distinct from old.sick_leave_quota
     or new.casual_leave_quota is distinct from old.casual_leave_quota then
    raise exception 'PERMISSION_DENIED_ADMIN_FIELDS' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_company_member_fields on public.company_members;
create trigger trg_protect_company_member_fields
  before update on public.company_members
  for each row execute function public.protect_company_member_fields();

create or replace function public.protect_company_directory_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_company_admin(old.company_id) then
    return new;
  end if;

  if new.company_id is distinct from old.company_id
     or new.uid is distinct from old.uid
     or new.role is distinct from old.role
     or new.is_active is distinct from old.is_active
     or new.department_id is distinct from old.department_id
     or new.designation is distinct from old.designation
     or new.join_date is distinct from old.join_date then
    raise exception 'PERMISSION_DENIED_ADMIN_FIELDS' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_company_directory_fields on public.company_directory;
create trigger trg_protect_company_directory_fields
  before update on public.company_directory
  for each row execute function public.protect_company_directory_fields();

-- 4. Enable Row Level Security on every table

alter table public.app_branding enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_directory enable row level security;
alter table public.company_invites enable row level security;
alter table public.company_departments enable row level security;
alter table public.company_settings enable row level security;
alter table public.company_holidays enable row level security;
alter table public.company_todos enable row level security;
alter table public.company_tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_activities enable row level security;
alter table public.content_items enable row level security;
alter table public.attendance enable row level security;
alter table public.leave_requests enable row level security;
alter table public.shared_folders enable row level security;
alter table public.shared_items enable row level security;
alter table public.public_shares enable row level security;
alter table public.notices enable row level security;
alter table public.notifications enable row level security;

-- 5. RLS Policies

-- app_branding (public read, platform owner ONLY write)
drop policy if exists "branding_select" on public.app_branding;
create policy "branding_select" on public.app_branding
  for select using (true);
drop policy if exists "branding_insert" on public.app_branding;
create policy "branding_insert" on public.app_branding
  for insert with check (public.is_platform_owner() and id = 'main');
drop policy if exists "branding_update" on public.app_branding;
create policy "branding_update" on public.app_branding
  for update using (public.is_platform_owner()) with check (public.is_platform_owner() and id = 'main');

-- companies
drop policy if exists "companies_select" on public.companies;
create policy "companies_select" on public.companies
  for select using (auth.uid() is not null and (owner_uid = auth.uid() or public.is_company_member(id)));
drop policy if exists "companies_insert" on public.companies;
create policy "companies_insert" on public.companies
  for insert with check (auth.uid() is not null and owner_uid = auth.uid());
drop policy if exists "companies_update" on public.companies;
create policy "companies_update" on public.companies
  for update using (public.is_company_admin(id)) with check (public.is_company_admin(id));
drop policy if exists "companies_delete" on public.companies;
create policy "companies_delete" on public.companies
  for delete using (public.is_company_owner(id) or public.is_platform_owner());

-- company_members
drop policy if exists "members_select" on public.company_members;
create policy "members_select" on public.company_members
  for select using (
    auth.uid() is not null and (
      uid = auth.uid()
      or public.is_company_admin(company_id)
      or (public.is_company_manager_or_admin(company_id) and department_id = public.my_department_id(company_id))
    )
  );
drop policy if exists "members_insert" on public.company_members;
create policy "members_insert" on public.company_members
  for insert with check (
    auth.uid() is not null and (
      (uid = auth.uid() and public.is_company_owner(company_id) and role = 'admin')
      or public.is_company_admin(company_id)
    )
  );
drop policy if exists "members_update" on public.company_members;
create policy "members_update" on public.company_members
  for update using (public.is_company_admin(company_id) or (uid = auth.uid() and is_active = true))
  with check (public.is_company_admin(company_id) or (uid = auth.uid() and is_active = true));
drop policy if exists "members_delete" on public.company_members;
create policy "members_delete" on public.company_members
  for delete using (public.is_company_admin(company_id));

-- company_directory
drop policy if exists "directory_select" on public.company_directory;
create policy "directory_select" on public.company_directory
  for select using (public.is_company_member(company_id));
drop policy if exists "directory_insert" on public.company_directory;
create policy "directory_insert" on public.company_directory
  for insert with check (
    public.is_company_admin(company_id)
    or (uid = auth.uid() and public.is_company_owner(company_id))
  );
drop policy if exists "directory_update" on public.company_directory;
create policy "directory_update" on public.company_directory
  for update using (public.is_company_admin(company_id) or (uid = auth.uid() and public.is_company_member(company_id)))
  with check (public.is_company_admin(company_id) or (uid = auth.uid() and public.is_company_member(company_id)));
drop policy if exists "directory_delete" on public.company_directory;
create policy "directory_delete" on public.company_directory
  for delete using (public.is_company_admin(company_id));

-- company_invites
drop policy if exists "invites_select" on public.company_invites;
create policy "invites_select" on public.company_invites
  for select using (public.is_company_admin(company_id));
drop policy if exists "invites_write" on public.company_invites;
create policy "invites_write" on public.company_invites
  for all using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- company_departments
drop policy if exists "departments_select" on public.company_departments;
create policy "departments_select" on public.company_departments
  for select using (public.is_company_member(company_id));
drop policy if exists "departments_write" on public.company_departments;
create policy "departments_write" on public.company_departments
  for all using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- company_settings
drop policy if exists "settings_select" on public.company_settings;
create policy "settings_select" on public.company_settings
  for select using (public.is_company_member(company_id));
drop policy if exists "settings_write" on public.company_settings;
create policy "settings_write" on public.company_settings
  for all using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- company_holidays
drop policy if exists "holidays_select" on public.company_holidays;
create policy "holidays_select" on public.company_holidays
  for select using (public.is_company_member(company_id));
drop policy if exists "holidays_write" on public.company_holidays;
create policy "holidays_write" on public.company_holidays
  for all using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- company_todos (strictly private per user)
drop policy if exists "todos_all" on public.company_todos;
create policy "todos_all" on public.company_todos
  for all using (public.is_company_member(company_id) and user_id = auth.uid())
  with check (public.is_company_member(company_id) and user_id = auth.uid());

-- company_tasks
drop policy if exists "tasks_select" on public.company_tasks;
create policy "tasks_select" on public.company_tasks
  for select using (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or auth.uid()::text = any(assignee_ids)
    )
  );
drop policy if exists "tasks_insert" on public.company_tasks;
create policy "tasks_insert" on public.company_tasks
  for insert with check (public.is_company_member(company_id) and created_by = auth.uid());
drop policy if exists "tasks_update" on public.company_tasks;
create policy "tasks_update" on public.company_tasks
  for update using (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or auth.uid()::text = any(assignee_ids)
    )
  )
  with check (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or auth.uid()::text = any(assignee_ids)
    )
  );
drop policy if exists "tasks_delete" on public.company_tasks;
create policy "tasks_delete" on public.company_tasks
  for delete using (public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid()));

-- task_comments
drop policy if exists "comments_select" on public.task_comments;
create policy "comments_select" on public.task_comments
  for select using (public.is_company_member(company_id));
drop policy if exists "comments_insert" on public.task_comments;
create policy "comments_insert" on public.task_comments
  for insert with check (public.is_company_member(company_id) and author_uid = auth.uid());
drop policy if exists "comments_delete" on public.task_comments;
create policy "comments_delete" on public.task_comments
  for delete using (public.is_company_admin(company_id) or (public.is_company_member(company_id) and author_uid = auth.uid()));

-- task_activities
drop policy if exists "activities_select" on public.task_activities;
create policy "activities_select" on public.task_activities
  for select using (public.is_company_member(company_id));
drop policy if exists "activities_insert" on public.task_activities;
create policy "activities_insert" on public.task_activities
  for insert with check (public.is_company_member(company_id) and actor_uid = auth.uid());

-- content_items
drop policy if exists "content_select" on public.content_items;
create policy "content_select" on public.content_items
  for select using (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or assignee_id = auth.uid()::text
    )
  );
drop policy if exists "content_insert" on public.content_items;
create policy "content_insert" on public.content_items
  for insert with check (public.is_company_member(company_id) and created_by = auth.uid());
drop policy if exists "content_update" on public.content_items;
create policy "content_update" on public.content_items
  for update using (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or assignee_id = auth.uid()::text
    )
  )
  with check (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id)
      or created_by = auth.uid()
      or assignee_id = auth.uid()::text
    )
  );
drop policy if exists "content_delete" on public.content_items;
create policy "content_delete" on public.content_items
  for delete using (
    public.is_company_manager_or_admin(company_id)
    or (public.is_company_member(company_id) and created_by = auth.uid())
  );

-- attendance (all active company members can view team attendance; writes stay restricted to self/admin)
drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select" on public.attendance
  for select using (public.is_company_member(company_id));
drop policy if exists "attendance_insert" on public.attendance;
create policy "attendance_insert" on public.attendance
  for insert with check (
    public.is_company_member(company_id) and (public.is_company_admin(company_id) or user_id = auth.uid())
  );
drop policy if exists "attendance_update" on public.attendance;
create policy "attendance_update" on public.attendance
  for update using (
    public.is_company_member(company_id) and (public.is_company_admin(company_id) or user_id = auth.uid())
  )
  with check (
    public.is_company_member(company_id) and (public.is_company_admin(company_id) or user_id = auth.uid())
  );
drop policy if exists "attendance_delete" on public.attendance;
create policy "attendance_delete" on public.attendance
  for delete using (public.is_company_admin(company_id));

-- leave_requests
drop policy if exists "leaves_select" on public.leave_requests;
create policy "leaves_select" on public.leave_requests
  for select using (
    public.is_company_member(company_id) and (
      public.is_company_manager_or_admin(company_id) or user_id = auth.uid()
    )
  );
drop policy if exists "leaves_insert" on public.leave_requests;
create policy "leaves_insert" on public.leave_requests
  for insert with check (public.is_company_member(company_id) and user_id = auth.uid() and status = 'pending');
drop policy if exists "leaves_update" on public.leave_requests;
create policy "leaves_update" on public.leave_requests
  for update using (public.is_company_manager_or_admin(company_id))
  with check (public.is_company_manager_or_admin(company_id));
drop policy if exists "leaves_delete" on public.leave_requests;
create policy "leaves_delete" on public.leave_requests
  for delete using (
    public.is_company_admin(company_id)
    or (public.is_company_member(company_id) and user_id = auth.uid() and status = 'pending')
  );

-- shared_folders
drop policy if exists "folders_select" on public.shared_folders;
create policy "folders_select" on public.shared_folders
  for select using (public.is_company_member(company_id));
drop policy if exists "folders_insert" on public.shared_folders;
create policy "folders_insert" on public.shared_folders
  for insert with check (public.is_company_member(company_id) and created_by = auth.uid());
drop policy if exists "folders_update" on public.shared_folders;
create policy "folders_update" on public.shared_folders
  for update using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  )
  with check (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );
drop policy if exists "folders_delete" on public.shared_folders;
create policy "folders_delete" on public.shared_folders
  for delete using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );

-- shared_items
drop policy if exists "items_select" on public.shared_items;
create policy "items_select" on public.shared_items
  for select using (
    public.is_company_member(company_id) and (
      public.is_company_admin(company_id)
      or created_by = auth.uid()
      or visibility = 'all'
      or (visibility = 'department' and department_id = public.my_department_id(company_id))
      or (visibility = 'users' and auth.uid()::text = any(allowed_user_ids))
    )
  );
drop policy if exists "items_insert" on public.shared_items;
create policy "items_insert" on public.shared_items
  for insert with check (public.is_company_member(company_id) and created_by = auth.uid());
drop policy if exists "items_update" on public.shared_items;
create policy "items_update" on public.shared_items
  for update using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  )
  with check (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );
drop policy if exists "items_delete" on public.shared_items;
create policy "items_delete" on public.shared_items
  for delete using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );

-- public_shares (read via get_public_share RPC; writes limited to active company members/admins)
drop policy if exists "shares_select" on public.public_shares;
create policy "shares_select" on public.public_shares
  for select using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );
drop policy if exists "shares_insert" on public.public_shares;
create policy "shares_insert" on public.public_shares
  for insert with check (public.is_company_member(company_id) and created_by = auth.uid());
drop policy if exists "shares_update" on public.public_shares;
create policy "shares_update" on public.public_shares
  for update using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  )
  with check (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );
drop policy if exists "shares_delete" on public.public_shares;
create policy "shares_delete" on public.public_shares
  for delete using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and created_by = auth.uid())
  );

-- notices
drop policy if exists "notices_select" on public.notices;
create policy "notices_select" on public.notices
  for select using (public.is_company_member(company_id));
drop policy if exists "notices_insert" on public.notices;
create policy "notices_insert" on public.notices
  for insert with check (public.is_company_manager_or_admin(company_id) and created_by = auth.uid());
drop policy if exists "notices_update" on public.notices;
create policy "notices_update" on public.notices
  for update using (public.is_company_manager_or_admin(company_id))
  with check (public.is_company_manager_or_admin(company_id));
drop policy if exists "notices_delete" on public.notices;
create policy "notices_delete" on public.notices
  for delete using (public.is_company_admin(company_id) or (public.is_company_manager_or_admin(company_id) and created_by = auth.uid()));

-- notifications
drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications
  for select using (public.is_company_member(company_id) and user_id = auth.uid());
drop policy if exists "notifications_insert" on public.notifications;
create policy "notifications_insert" on public.notifications
  for insert with check (public.is_company_member(company_id));
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications
  for update using (public.is_company_member(company_id) and user_id = auth.uid())
  with check (public.is_company_member(company_id) and user_id = auth.uid());
drop policy if exists "notifications_delete" on public.notifications;
create policy "notifications_delete" on public.notifications
  for delete using (
    public.is_company_admin(company_id) or (public.is_company_member(company_id) and user_id = auth.uid())
  );

-- 6. Schema, Table & Function Privileges (Fixes "permission denied for table companies" / 42501)

grant usage on schema public to anon, authenticated;

-- Reset broad anon access first, then grant only explicitly required public reads/RPCs
revoke all on all tables in schema public from anon;

grant select on table public.app_branding to anon, authenticated;

grant select, insert, update, delete on table
  public.app_branding,
  public.companies,
  public.company_members,
  public.company_directory,
  public.company_invites,
  public.company_departments,
  public.company_settings,
  public.company_holidays,
  public.company_todos,
  public.company_tasks,
  public.task_comments,
  public.task_activities,
  public.content_items,
  public.attendance,
  public.leave_requests,
  public.shared_folders,
  public.shared_items,
  public.public_shares,
  public.notices,
  public.notifications
to authenticated;

-- Function execution grants (explicit least-privilege)
revoke execute on function public.is_platform_owner() from public, anon;
revoke execute on function public.get_my_invite(text) from public, anon;
revoke execute on function public.create_company_workspace(text, text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.join_company_by_slug(text, text, text, text, text, text) from public, anon;
revoke execute on function public.request_or_join_company_by_slug(text, text, text, text, text, text) from public, anon;
revoke execute on function public.admin_activate_created_member(text, uuid, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.admin_reset_member_password(text, uuid, text) from public, anon;

grant execute on function public.resolve_company_by_slug(text) to anon, authenticated;
grant execute on function public.get_public_share(text) to anon, authenticated;
grant execute on function public.unlock_public_share(text, text) to anon, authenticated;

grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.is_company_owner(text) to authenticated;
grant execute on function public.is_company_admin(text) to authenticated;
grant execute on function public.is_company_manager_or_admin(text) to authenticated;
grant execute on function public.is_company_member(text) to authenticated;
grant execute on function public.my_department_id(text) to authenticated;
grant execute on function public.get_my_invite(text) to authenticated;
grant execute on function public.create_company_workspace(text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.join_company_by_slug(text, text, text, text, text, text) to authenticated;
grant execute on function public.request_or_join_company_by_slug(text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_activate_created_member(text, uuid, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_reset_member_password(text, uuid, text) to authenticated;

-- 7. Platform Owner (Super Admin) Console RPCs
-- Every RPC enforces public.is_platform_owner() strictly on the server.

create or replace function public.platform_list_companies()
returns table (
  company_id text,
  name text,
  slug text,
  industry text,
  owner_uid uuid,
  owner_name text,
  owner_email text,
  owner_phone text,
  is_active boolean,
  member_count bigint,
  active_member_count bigint,
  task_count bigint,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_platform_owner() then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  return query
  select
    c.id::text as company_id,
    c.name::text as name,
    c.slug::text as slug,
    c.industry::text as industry,
    c.owner_uid::uuid as owner_uid,
    coalesce(
      nullif(trim(m_own.full_name::text), ''),
      nullif(trim((u.raw_user_meta_data ->> 'full_name')::text), ''),
      nullif(split_part(coalesce(u.email::text, ''), '@', 1), ''),
      'Owner'
    )::text as owner_name,
    coalesce(nullif(u.email::text, ''), m_own.email::text, '')::text as owner_email,
    coalesce(nullif(m_own.phone::text, ''), nullif(u.phone::text, ''), '')::text as owner_phone,
    coalesce(c.is_active, true)::boolean as is_active,
    (select count(*) from public.company_members cm where cm.company_id = c.id)::bigint as member_count,
    (select count(*) from public.company_members cm where cm.company_id = c.id and cm.is_active = true)::bigint as active_member_count,
    (select count(*) from public.company_tasks tk where tk.company_id = c.id)::bigint as task_count,
    c.created_at::timestamptz as created_at,
    c.updated_at::timestamptz as updated_at
  from public.companies c
  left join auth.users u on u.id = c.owner_uid
  left join public.company_members m_own on m_own.company_id = c.id and m_own.uid = c.owner_uid
  order by c.created_at desc;
end;
$$;

create or replace function public.platform_list_company_owners()
returns table (
  owner_uid uuid,
  owner_name text,
  owner_email text,
  owner_phone text,
  company_count bigint,
  active_company_count bigint,
  total_employees bigint,
  is_active boolean,
  last_sign_in_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_platform_owner() then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  return query
  with owner_agg as (
    select
      c.owner_uid,
      count(*)::bigint as company_count,
      count(*) filter (where c.is_active = true)::bigint as active_company_count,
      coalesce(sum((select count(*) from public.company_members cm where cm.company_id = c.id)), 0)::bigint as total_employees,
      bool_or(c.is_active)::boolean as any_active,
      min(c.created_at)::timestamptz as first_company_at
    from public.companies c
    group by c.owner_uid
  )
  select
    oa.owner_uid::uuid as owner_uid,
    coalesce(
      nullif(trim((u.raw_user_meta_data ->> 'full_name')::text), ''),
      (select nullif(trim(m.full_name::text), '') from public.company_members m where m.uid = oa.owner_uid order by m.created_at asc limit 1),
      nullif(split_part(coalesce(u.email::text, ''), '@', 1), ''),
      'Owner'
    )::text as owner_name,
    coalesce(u.email::text, '')::text as owner_email,
    coalesce(
      nullif(u.phone::text, ''),
      (select nullif(trim(m.phone::text), '') from public.company_members m where m.uid = oa.owner_uid and m.phone <> '' limit 1),
      ''
    )::text as owner_phone,
    oa.company_count::bigint as company_count,
    oa.active_company_count::bigint as active_company_count,
    oa.total_employees::bigint as total_employees,
    coalesce(oa.any_active, false)::boolean as is_active,
    u.last_sign_in_at::timestamptz as last_sign_in_at,
    coalesce(u.created_at::timestamptz, oa.first_company_at::timestamptz)::timestamptz as created_at
  from owner_agg oa
  left join auth.users u on u.id = oa.owner_uid
  order by coalesce(u.created_at, oa.first_company_at) desc;
end;
$$;

create or replace function public.platform_update_company(
  p_company_id text,
  p_name text,
  p_slug text,
  p_industry text default '',
  p_is_active boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(coalesce(p_name, '')), 120);
  v_slug text := lower(regexp_replace(trim(coalesce(p_slug, '')), '[^a-z0-9\-]', '-', 'g'));
  v_industry text := left(trim(coalesce(p_industry, '')), 80);
begin
  if auth.uid() is null or not public.is_platform_owner() then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  v_slug := regexp_replace(v_slug, '-+', '-', 'g');
  v_slug := trim(both '-' from v_slug);

  if v_name = '' or char_length(v_slug) < 2 or char_length(v_slug) > 64
     or v_slug = any(array['assets', 'src', 'api', 'share', 'public', 'index', 'owner', 'admin', 'superadmin', 'login', 'logout', 'signup', 'settings', 'dashboard']) then
    raise exception 'INVALID_COMPANY_SLUG' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.companies
    where slug = v_slug and id <> p_company_id
  ) then
    raise exception 'SLUG_TAKEN' using errcode = '23505';
  end if;

  update public.companies
    set name = v_name,
        slug = v_slug,
        industry = v_industry,
        is_active = coalesce(p_is_active, true),
        updated_at = now()
    where id = p_company_id;

  if not found then
    raise exception 'COMPANY_NOT_FOUND' using errcode = 'P0002';
  end if;

  update public.company_settings
    set company_name = v_name,
        updated_at = now()
    where company_id = p_company_id;
end;
$$;

create or replace function public.platform_delete_company(
  p_company_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_platform_owner() then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  delete from public.companies where id = p_company_id;
  if not found then
    raise exception 'COMPANY_NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.platform_list_companies() from public, anon;
revoke execute on function public.platform_list_company_owners() from public, anon;
revoke execute on function public.platform_update_company(text, text, text, text, boolean) from public, anon;
revoke execute on function public.platform_delete_company(text) from public, anon;

grant execute on function public.platform_list_companies() to authenticated;
grant execute on function public.platform_list_company_owners() to authenticated;
grant execute on function public.platform_update_company(text, text, text, text, boolean) to authenticated;
grant execute on function public.platform_delete_company(text) to authenticated;

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';
