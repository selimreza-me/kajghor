import React from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Kanban,
  CalendarDays,
  Clock,
  FolderOpen,
  Users,
  Megaphone,
  BarChart3,
  Settings,
  Bell,
  Globe,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  Building2,
  ArrowLeftRight,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { supabase, logOutUser, mapSupabaseUser, type AppAuthUser } from './lib/supabase';
import {
  clearNotifications,
  ensureCompanyMemberProfile,
  fetchAppBranding,
  fetchAttendanceScoped,
  fetchCompanySettings,
  fetchContentScoped,
  fetchDepartments,
  fetchDirectory,
  fetchHolidays,
  fetchInvites,
  fetchLeavesScoped,
  fetchNotices,
  fetchNotifications,
  fetchSharedFolders,
  fetchSharedItemsScoped,
  fetchTasksScoped,
  fetchTodos,
  fetchUserMemberships,
  fetchUsersScoped,
  isPlatformOwnerEmail,
  markNotificationsRead,
  requestOrJoinCompanyBySlug,
  resolveCompanyBySlug,
  seedStarterWorkspace,
} from './lib/store';
import {
  DEFAULT_COMPANY_SETTINGS,
  isOwnerRouteLocation,
  readCompanySlugFromLocation,
  replaceCompanyUrl,
  replaceOwnerUrl,
} from './lib/dhaka';
import { applyAppFavicon } from './lib/favicon';
import { t, type TranslationKey } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { EmployeeLoginView } from './components/EmployeeLoginView';
import { OwnerLoginView } from './components/OwnerLoginView';
import { CompanyHubView } from './components/CompanyHubView';
import { SuperAdminView } from './components/SuperAdminView';
import { PublicShareView } from './components/PublicShareView';
import { DashboardView } from './components/DashboardView';
import { TodosView } from './components/TodosView';
import { TasksView } from './components/TasksView';
import { ContentCalendarView } from './components/ContentCalendarView';
import { AttendanceLeaveView } from './components/AttendanceLeaveView';
import { FilesShareView } from './components/FilesShareView';
import { EmployeesView } from './components/EmployeesView';
import { NoticesView } from './components/NoticesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { BrandLogo } from './components/BrandLogo';
import { Avatar, SkeletonRows } from './components/ui';
import type {
  AppBranding,
  AppNotification,
  AttendanceRecord,
  CompanySettings,
  CompanySlugRecord,
  ContentItem,
  Department,
  DirectoryMember,
  EmployeeInvite,
  Holiday,
  LangCode,
  LeaveRequest,
  Notice,
  SharedFolder,
  SharedItem,
  TaskItem,
  ThemeMode,
  TodoItem,
  UserCompanyMembership,
  UserProfile,
  ViewId,
} from './types';

const NAV_ITEMS: { id: ViewId; key: TranslationKey; icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', key: 'navDashboard', icon: LayoutDashboard },
  { id: 'todos', key: 'navTodos', icon: CheckSquare },
  { id: 'tasks', key: 'navTasks', icon: Kanban },
  { id: 'content', key: 'navContent', icon: CalendarDays },
  { id: 'attendance', key: 'navAttendance', icon: Clock },
  { id: 'files', key: 'navFiles', icon: FolderOpen },
  { id: 'employees', key: 'navEmployees', icon: Users },
  { id: 'notices', key: 'navNotices', icon: Megaphone },
  { id: 'reports', key: 'navReports', icon: BarChart3 },
  { id: 'settings', key: 'navSettings', icon: Settings },
];

const LAST_COMPANY_KEY = 'kajghor_company_id';

export default function App() {
  const [shareToken, setShareToken] = React.useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });
  const [ownerRoute, setOwnerRoute] = React.useState<boolean>(() => isOwnerRouteLocation());
  const [requestedSlug, setRequestedSlug] = React.useState<string | null>(() => {
    const parsed = readCompanySlugFromLocation();
    return parsed.slug;
  });

  // Clean up legacy ?company=<slug> query URLs into /<slug>
  React.useEffect(() => {
    if (ownerRoute) return;
    const parsed = readCompanySlugFromLocation();
    if (parsed.fromLegacyQuery && parsed.slug && !shareToken) {
      replaceCompanyUrl(parsed.slug);
    }
  }, [shareToken, ownerRoute]);

  // Keep ownerRoute and requestedSlug synced on browser back/forward navigation
  React.useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setShareToken(params.get('share'));
      setOwnerRoute(isOwnerRouteLocation());
      setRequestedSlug(readCompanySlugFromLocation().slug);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [targetCompany, setTargetCompany] = React.useState<CompanySlugRecord | null>(null);
  const [targetCompanyLoading, setTargetCompanyLoading] = React.useState(false);

  const [lang, setLang] = React.useState<LangCode>(() => {
    const saved = window.localStorage.getItem('kajghor_lang');
    return saved === 'en' ? 'en' : 'bn';
  });
  const [theme, setTheme] = React.useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('kajghor_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [authReady, setAuthReady] = React.useState(false);
  const [authUser, setAuthUser] = React.useState<AppAuthUser | null>(null);
  const [branding, setBranding] = React.useState<AppBranding | null>(null);

  // Multi-company state
  const [membershipsReady, setMembershipsReady] = React.useState(false);
  const [memberships, setMemberships] = React.useState<UserCompanyMembership[]>([]);
  const [activeCompany, setActiveCompany] = React.useState<UserCompanyMembership | null>(null);
  const activeCompanyRef = React.useRef<UserCompanyMembership | null>(null);
  activeCompanyRef.current = activeCompany;

  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = React.useState(false);
  const [activeView, setActiveView] = React.useState<ViewId>('dashboard');
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [loadError, setLoadError] = React.useState('');
  const [accessDeniedCompany, setAccessDeniedCompany] = React.useState<{
    companyName: string;
    slug: string;
  } | null>(null);
  const [enteredFromSuperAdmin, setEnteredFromSuperAdmin] = React.useState(false);

  // Per-company workspace data
  const [settings, setSettings] = React.useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [directory, setDirectory] = React.useState<DirectoryMember[]>([]);
  const [users, setUsers] = React.useState<UserProfile[]>([]);
  const [invites, setInvites] = React.useState<EmployeeInvite[]>([]);
  const [holidays, setHolidays] = React.useState<Holiday[]>([]);
  const [todos, setTodos] = React.useState<TodoItem[]>([]);
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [contentItems, setContentItems] = React.useState<ContentItem[]>([]);
  const [attendance, setAttendance] = React.useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = React.useState<LeaveRequest[]>([]);
  const [folders, setFolders] = React.useState<SharedFolder[]>([]);
  const [sharedItems, setSharedItems] = React.useState<SharedItem[]>([]);
  const [notices, setNotices] = React.useState<Notice[]>([]);
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('kajghor_theme', theme);
  }, [theme]);

  React.useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem('kajghor_lang', lang);
  }, [lang]);

  React.useEffect(() => {
    let alive = true;
    fetchAppBranding()
      .then((res) => {
        if (alive && res) setBranding(res);
      })
      .catch(() => {
        // Fallback to default brand wordmark
      });
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => {
    applyAppFavicon(branding);
    const customTitle = branding?.siteTitle?.trim();
    document.title = customTitle || 'কাজঘর (KajGhor) — Team Management Software';
  }, [branding]);

  // Resolve requested /<slug> for dedicated employee login screen
  React.useEffect(() => {
    if (!requestedSlug) {
      setTargetCompany(null);
      setTargetCompanyLoading(false);
      return;
    }
    let alive = true;
    setTargetCompanyLoading(true);
    resolveCompanyBySlug(requestedSlug)
      .then((rec) => {
        if (alive) setTargetCompany(rec);
      })
      .catch(() => {
        if (alive) setTargetCompany(null);
      })
      .finally(() => {
        if (alive) setTargetCompanyLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [requestedSlug]);

  const clearWorkspaceData = React.useCallback(() => {
    setProfile(null);
    setSettings(DEFAULT_COMPANY_SETTINGS);
    setDepartments([]);
    setDirectory([]);
    setUsers([]);
    setInvites([]);
    setHolidays([]);
    setTodos([]);
    setTasks([]);
    setContentItems([]);
    setAttendance([]);
    setLeaves([]);
    setFolders([]);
    setSharedItems([]);
    setNotices([]);
    setNotifications([]);
  }, []);

  React.useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const mapped = mapSupabaseUser(data.session?.user ?? null);
      setAuthUser(mapped);
      setAuthReady(true);
      if (!mapped) {
        setMemberships([]);
        setActiveCompany(null);
        setMembershipsReady(false);
        setEnteredFromSuperAdmin(false);
        clearWorkspaceData();
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const mapped = mapSupabaseUser(session?.user ?? null);
      setAuthUser(mapped);
      setAuthReady(true);
      if (!mapped) {
        setMemberships([]);
        setActiveCompany(null);
        setMembershipsReady(false);
        setEnteredFromSuperAdmin(false);
        clearWorkspaceData();
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [clearWorkspaceData]);

  const loadMemberships = React.useCallback(async (u: AppAuthUser) => {
    try {
      const list = await fetchUserMemberships(u.uid);
      setMemberships(list);
      return list;
    } catch (err) {
      console.error('Failed to load memberships:', err);
      setLoadError(err instanceof Error ? err.message : String(err));
      return [];
    } finally {
      setMembershipsReady(true);
    }
  }, []);

  // Resolve initial company panel after login
  React.useEffect(() => {
    if (!authReady || !authUser || shareToken) return;
    // Stay strictly on the dedicated /owner console when owner visits /owner
    if (ownerRoute) {
      setMembershipsReady(true);
      setActiveCompany(null);
      return;
    }
    // Skip re-fetching memberships when user just selected/created the active company for this slug
    if (activeCompanyRef.current && requestedSlug && activeCompanyRef.current.slug === requestedSlug) {
      return;
    }
    let alive = true;
    setMembershipsReady(false);
    setLoadError('');
    setAccessDeniedCompany(null);

    (async () => {
      let list = await loadMemberships(authUser);
      if (!alive) return;

      if (requestedSlug) {
        const existing = list.find((m) => m.slug === requestedSlug);
        if (existing) {
          setActiveCompany(existing);
          window.localStorage.setItem(LAST_COMPANY_KEY, existing.companyId);
          return;
        }
        try {
          const result = await requestOrJoinCompanyBySlug({ slug: requestedSlug, user: authUser });
          if (!alive) return;
          if (result.joinStatus === 'unauthorized') {
            window.localStorage.removeItem(LAST_COMPANY_KEY);
            setAccessDeniedCompany({
              companyName: result.membership.companyName || requestedSlug,
              slug: requestedSlug,
            });
            setActiveCompany(null);
            return;
          }
          list = await loadMemberships(authUser);
          setActiveCompany(list.find((m) => m.companyId === result.membership.companyId) ?? result.membership);
          window.localStorage.setItem(LAST_COMPANY_KEY, result.membership.companyId);
          return;
        } catch (err) {
          if (alive) {
            setLoadError(
              err instanceof Error && err.message === 'COMPANY_NOT_FOUND'
                ? t(lang, 'companyNotFoundError')
                : err instanceof Error ? err.message : String(err),
            );
          }
        }
      }

      const lastId = window.localStorage.getItem(LAST_COMPANY_KEY);
      if (lastId) {
        const matched = list.find((m) => m.companyId === lastId && m.isActive);
        if (matched && alive) {
          setActiveCompany(matched);
          replaceCompanyUrl(matched.slug);
          return;
        }
      }
      if (alive) setActiveCompany(null);
    })();

    return () => {
      alive = false;
    };
  }, [authReady, authUser, shareToken, ownerRoute, requestedSlug, loadMemberships, lang]);

  const loadWorkspace = React.useCallback(async (u: AppAuthUser, company: UserCompanyMembership) => {
    setDataLoading(true);
    setLoadError('');
    const companyId = company.companyId;
    try {
      const prof = await ensureCompanyMemberProfile(companyId, {
        uid: u.uid,
        email: u.email,
        phone: u.phone,
        displayName: u.displayName,
        photoURL: u.photoURL,
      });
      setProfile(prof);
      if (!prof.isActive) {
        setDataLoading(false);
        return;
      }
      const [
        st,
        deps,
        dir,
        usr,
        inv,
        hol,
        td,
        tk,
        cnt,
        att,
        lv,
        fld,
        shr,
        ntc,
        ntf,
      ] = await Promise.all([
        fetchCompanySettings(companyId, company.companyName),
        fetchDepartments(companyId),
        fetchDirectory(companyId),
        fetchUsersScoped(companyId, prof),
        fetchInvites(companyId, prof.role === 'admin'),
        fetchHolidays(companyId),
        fetchTodos(companyId, prof.uid),
        fetchTasksScoped(companyId, prof),
        fetchContentScoped(companyId, prof),
        fetchAttendanceScoped(companyId, prof),
        fetchLeavesScoped(companyId, prof),
        fetchSharedFolders(companyId),
        fetchSharedItemsScoped(companyId, prof),
        fetchNotices(companyId),
        fetchNotifications(companyId, prof.uid),
      ]);
      setSettings(st);
      setDepartments(deps);
      setDirectory(dir);
      setUsers(usr);
      setInvites(inv);
      setHolidays(hol);
      setTodos(td);
      setTasks(tk);
      setContentItems(cnt);
      setAttendance(att);
      setLeaves(lv);
      setFolders(fld);
      setSharedItems(shr);
      setNotices(ntc);
      setNotifications(ntf);
    } catch (err) {
      console.error('Workspace load error:', err);
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setDataLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (authReady && authUser && activeCompany && !shareToken) {
      void loadWorkspace(authUser, activeCompany);
    }
  }, [authReady, authUser, activeCompany, shareToken, loadWorkspace]);

  const refreshAll = React.useCallback(async () => {
    if (authUser && activeCompany) {
      await loadWorkspace(authUser, activeCompany);
    }
  }, [authUser, activeCompany, loadWorkspace]);

  const handleSelectCompany = (m: UserCompanyMembership) => {
    clearWorkspaceData();
    setActiveCompany(m);
    setActiveView('dashboard');
    window.localStorage.setItem(LAST_COMPANY_KEY, m.companyId);
    replaceCompanyUrl(m.slug);
    setRequestedSlug(m.slug);
  };

  const handleSwitchCompany = () => {
    const returnToOwner = enteredFromSuperAdmin;
    clearWorkspaceData();
    setAccessDeniedCompany(null);
    setActiveCompany(null);
    setDrawerOpen(false);
    setEnteredFromSuperAdmin(false);
    window.localStorage.removeItem(LAST_COMPANY_KEY);
    if (returnToOwner) {
      replaceOwnerUrl();
      setRequestedSlug(null);
      setOwnerRoute(true);
      return;
    }
    setOwnerRoute(false);
    replaceCompanyUrl(null);
    setRequestedSlug(null);
    if (authUser) {
      void loadMemberships(authUser);
    }
  };

  const handleReturnToSuperAdmin = () => {
    clearWorkspaceData();
    setAccessDeniedCompany(null);
    setActiveCompany(null);
    setDrawerOpen(false);
    setEnteredFromSuperAdmin(false);
    window.localStorage.removeItem(LAST_COMPANY_KEY);
    replaceOwnerUrl();
    setRequestedSlug(null);
    setOwnerRoute(true);
  };

  const handleGoHomeFromOwner = () => {
    setEnteredFromSuperAdmin(false);
    setActiveCompany(null);
    setOwnerRoute(false);
    replaceCompanyUrl(null);
    setRequestedSlug(null);
    if (authUser) {
      void loadMemberships(authUser);
    }
  };

  const handleCompanyRenamed = (newName: string) => {
    if (!activeCompany) return;
    setActiveCompany({ ...activeCompany, companyName: newName });
    setMemberships((prev) =>
      prev.map((m) => (m.companyId === activeCompany.companyId ? { ...m, companyName: newName } : m)),
    );
  };

  const handleSelectSlugFromLogin = (slug: string) => {
    setOwnerRoute(false);
    replaceCompanyUrl(slug);
    setRequestedSlug(slug);
  };

  const handleSeedStarter = async () => {
    if (!profile || !activeCompany) return;
    await seedStarterWorkspace(activeCompany.companyId, activeCompany.companyName, profile);
    await refreshAll();
  };

  const handleLogout = async () => {
    window.localStorage.removeItem(LAST_COMPANY_KEY);
    setAccessDeniedCompany(null);
    setActiveCompany(null);
    setEnteredFromSuperAdmin(false);
    clearWorkspaceData();
    await logOutUser();
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    if (!activeCompany) return;
    const unread = notifications.filter((n) => !n.isRead);
    await markNotificationsRead(activeCompany.companyId, unread.map((n) => n.id));
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const clearAllNotifications = async () => {
    if (!activeCompany || notifications.length === 0) return;
    const ids = notifications.map((n) => n.id);
    await clearNotifications(activeCompany.companyId, ids);
    setNotifications([]);
  };

  const isPlatformOwner = Boolean(authUser && isPlatformOwnerEmail(authUser.email));
  const isInspectingCustomer = Boolean(isPlatformOwner && activeCompany && !activeCompany.isOwner);
  const canViewEmployees = (profile?.role ?? activeCompany?.role) !== 'employee';
  const visibleNavItems = React.useMemo(
    () => (canViewEmployees ? NAV_ITEMS : NAV_ITEMS.filter((i) => i.id !== 'employees')),
    [canViewEmployees],
  );

  React.useEffect(() => {
    if (profile?.role === 'employee' && activeView === 'employees') {
      setActiveView('dashboard');
    }
  }, [profile, activeView]);

  const handleNavigate = (view: ViewId) => {
    if (view === 'employees' && !canViewEmployees) return;
    setActiveView(view);
  };

  const currentNav = visibleNavItems.find((i) => i.id === activeView) ?? visibleNavItems[0];

  if (shareToken) {
    return (
      <ErrorBoundary>
        <PublicShareView
          token={shareToken}
          lang={lang}
          branding={branding}
          onExit={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete('share');
            window.history.replaceState({}, '', url.toString());
            setShareToken(null);
          }}
        />
      </ErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 text-sm">
        {t(lang, 'loading')}
      </div>
    );
  }

  if (!authUser) {
    if (ownerRoute) {
      return (
        <ErrorBoundary>
          <OwnerLoginView
            lang={lang}
            theme={theme}
            branding={branding}
            onGoHome={handleGoHomeFromOwner}
            onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
            onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
          />
        </ErrorBoundary>
      );
    }
    if (requestedSlug) {
      return (
        <ErrorBoundary>
          <EmployeeLoginView
            lang={lang}
            theme={theme}
            branding={branding}
            slug={requestedSlug}
            targetCompany={targetCompany}
            companyLoading={targetCompanyLoading}
            onGoToOwnerPortal={() => {
              replaceCompanyUrl(null);
              setRequestedSlug(null);
              setTargetCompany(null);
            }}
            onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
            onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
          />
        </ErrorBoundary>
      );
    }
    return (
      <ErrorBoundary>
        <LoginView
          lang={lang}
          theme={theme}
          branding={branding}
          onSelectSlug={handleSelectSlugFromLogin}
          onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
        />
      </ErrorBoundary>
    );
  }

  // Strictly protect /owner route: non-owners see access denied, never the owner panel
  if (ownerRoute && !isPlatformOwner) {
    return (
      <ErrorBoundary>
        <OwnerLoginView
          lang={lang}
          theme={theme}
          branding={branding}
          unauthorizedEmail={authUser.email}
          onSignOut={() => void handleLogout()}
          onGoHome={handleGoHomeFromOwner}
          onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
        />
      </ErrorBoundary>
    );
  }

  if (!membershipsReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 text-sm">
        {t(lang, 'loading')}
      </div>
    );
  }

  if (!activeCompany && accessDeniedCompany) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl flex items-center justify-center bg-red-50 dark:bg-red-950/50 text-red-600">
            <Building2 className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'এই কোম্পানিতে আপনার অ্যাক্সেস নেই' : 'Access Not Granted'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {lang === 'bn'
              ? `আপনার অ্যাকাউন্টটি "${accessDeniedCompany.companyName}" কোম্পানিতে যুক্ত করা হয়নি। অনুগ্রহ করে কোম্পানির অ্যাডমিনের সাথে যোগাযোগ করুন অথবা সঠিক লগইন তথ্য ব্যবহার করুন।`
              : `Your account has not been added to "${accessDeniedCompany.companyName}". Please contact the company admin or sign in with an authorized account.`}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleSwitchCompany}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
            >
              {lang === 'bn' ? 'মালিক পোর্টালে যান' : 'Owner Portal'}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-sm font-medium cursor-pointer"
            >
              {t(lang, 'logout')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeCompany && isPlatformOwner && ownerRoute) {
    return (
      <ErrorBoundary>
        <SuperAdminView
          lang={lang}
          theme={theme}
          branding={branding}
          user={{
            uid: authUser.uid,
            email: authUser.email,
            phone: authUser.phone,
            displayName: authUser.displayName,
            photoURL: authUser.photoURL,
          }}
          onBackToHub={handleGoHomeFromOwner}
          onEnterCompany={(m) => {
            setOwnerRoute(false);
            setEnteredFromSuperAdmin(true);
            handleSelectCompany(m);
          }}
          onBrandingUpdated={setBranding}
          onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
        />
      </ErrorBoundary>
    );
  }

  if (!activeCompany) {
    return (
      <ErrorBoundary>
        <CompanyHubView
          lang={lang}
          theme={theme}
          branding={branding}
          user={{
            uid: authUser.uid,
            email: authUser.email,
            phone: authUser.phone,
            displayName: authUser.displayName,
            photoURL: authUser.photoURL,
          }}
          memberships={memberships}
          onSelectCompany={(m) => {
            setEnteredFromSuperAdmin(false);
            handleSelectCompany(m);
          }}
          onRefreshMemberships={async () => {
            await loadMemberships(authUser);
          }}
          onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
        />
      </ErrorBoundary>
    );
  }

  if (profile && !profile.isActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-4">
          <h1 className="text-lg font-semibold text-red-600">{t(lang, 'accountDisabledTitle')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t(lang, 'accountDisabledDesc')}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={handleSwitchCompany}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer"
            >
              {t(lang, 'switchCompany')}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium cursor-pointer"
            >
              {t(lang, 'logout')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <BrandLogo lang={lang} branding={branding} size="md" />
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Active company indicator & switcher */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={handleSwitchCompany}
          className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer text-left"
          title={t(lang, 'switchCompany')}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-orange-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {activeCompany.companyName}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                /{activeCompany.slug}
              </p>
            </div>
          </div>
          <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setDrawerOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t(lang, item.key)}</span>
            </button>
          );
        })}
      </nav>

      {profile && (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <Avatar src={profile.avatarUrl} name={profile.fullName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {profile.fullName}
              </p>
              <p className="text-[11px] text-slate-500 capitalize truncate">
                {profile.role === 'admin'
                  ? t(lang, 'roleAdmin')
                  : profile.role === 'manager'
                    ? t(lang, 'roleManager')
                    : t(lang, 'roleEmployee')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t(lang, 'logout')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-64 h-full">{sidebarContent}</div>
            <div className="flex-1 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base lg:text-lg font-semibold font-display truncate">
                  {t(lang, currentNav.key)}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span className="hidden sm:inline">{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
                aria-label="Toggle theme"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={t(lang, 'notifications')}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-orange-600" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 z-40 space-y-2">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="text-xs font-semibold">{t(lang, 'notifications')}</span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void markAllRead()}
                            className="text-[11px] font-medium text-orange-600 hover:underline cursor-pointer"
                          >
                            {t(lang, 'markAllRead')}
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void clearAllNotifications()}
                            className="text-[11px] font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:underline cursor-pointer"
                          >
                            {lang === 'bn' ? 'মুছুন' : 'Clear'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.linkView) handleNavigate(n.linkView as ViewId);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left py-2.5 space-y-0.5 hover:opacity-80 cursor-pointer"
                        >
                          <p className={`text-xs ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'font-semibold text-slate-900 dark:text-white'}`}>
                            {n.title}
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-2">{n.message}</p>
                        </button>
                      ))}
                      {notifications.length === 0 && (
                        <p className="text-xs text-slate-500 py-5 text-center">{t(lang, 'noNotifications')}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {isInspectingCustomer && (
            <div className="bg-slate-900 dark:bg-orange-950/90 text-white px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-800 dark:border-orange-900/60">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-orange-400 shrink-0" />
                <span className="truncate">
                  {lang === 'bn'
                    ? `মালিক মোড: "${activeCompany.companyName}" অ্যাকাউন্টটি দেখছেন`
                    : `Owner Mode: Viewing "${activeCompany.companyName}" workspace`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleReturnToSuperAdmin}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'মালিক প্যানেলে ফিরুন' : 'Back to Owner Panel'}
              </button>
            </div>
          )}

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-10 max-w-[1400px] w-full mx-auto">
            {loadError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {loadError}
              </div>
            )}

            {dataLoading && !profile ? (
              <SkeletonRows count={6} />
            ) : profile ? (
              <>
                {activeView === 'dashboard' && (
                  <DashboardView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    settings={settings}
                    directory={directory}
                    tasks={tasks}
                    attendance={attendance}
                    contentItems={contentItems}
                    notices={notices}
                    notifications={notifications}
                    onNavigate={handleNavigate}
                    onRefresh={refreshAll}
                    onSeedStarter={handleSeedStarter}
                  />
                )}
                {activeView === 'todos' && (
                  <TodosView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    todos={todos}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'tasks' && (
                  <TasksView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    directory={directory}
                    departments={departments}
                    tasks={tasks}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'content' && (
                  <ContentCalendarView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    directory={directory}
                    items={contentItems}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'attendance' && (
                  <AttendanceLeaveView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    settings={settings}
                    directory={directory}
                    attendance={attendance}
                    leaves={leaves}
                    holidays={holidays}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'files' && (
                  <FilesShareView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    directory={directory}
                    departments={departments}
                    folders={folders}
                    items={sharedItems}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'employees' && profile.role !== 'employee' && (
                  <EmployeesView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    companySlug={activeCompany.slug}
                    companyOwnerUid={
                      targetCompany && targetCompany.companyId === activeCompany.companyId
                        ? targetCompany.ownerUid
                        : (activeCompany.isOwner ? authUser.uid : undefined)
                    }
                    profile={profile}
                    users={users}
                    directory={directory}
                    invites={invites}
                    departments={departments}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'notices' && (
                  <NoticesView
                    lang={lang}
                    companyId={activeCompany.companyId}
                    profile={profile}
                    directory={directory}
                    departments={departments}
                    notices={notices}
                    onRefresh={refreshAll}
                  />
                )}
                {activeView === 'reports' && (
                  <ReportsView
                    lang={lang}
                    profile={profile}
                    directory={directory}
                    tasks={tasks}
                    attendance={attendance}
                  />
                )}
                {activeView === 'settings' && (
                  <SettingsView
                    lang={lang}
                    theme={theme}
                    companyId={activeCompany.companyId}
                    companySlug={activeCompany.slug}
                    profile={profile}
                    settings={settings}
                    tasks={tasks}
                    contentItems={contentItems}
                    attendance={attendance}
                    leaves={leaves}
                    notices={notices}
                    onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                    onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
                    onRefresh={refreshAll}
                    onCompanyRenamed={handleCompanyRenamed}
                  />
                )}
              </>
            ) : null}
          </main>

          {/* Compact Mobile Bottom Quick Nav */}
          <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 z-30 no-print">
            {(['dashboard', 'tasks', 'content', 'attendance', 'files'] as ViewId[]).map((vid) => {
              const item = NAV_ITEMS.find((n) => n.id === vid)!;
              const Icon = item.icon;
              const active = activeView === vid;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => setActiveView(vid)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                    active ? 'text-orange-600 dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-[64px]">{t(lang, item.key)}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </ErrorBoundary>
  );
}
