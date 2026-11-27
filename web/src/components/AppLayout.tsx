import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FolderHeart,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  X,
} from "lucide-react";

import { api, errorDetail } from "../lib/api";
import { homeForRole, roleLabel, useAuth } from "../lib/auth";
import { formatRelative } from "../lib/format";
import { useHealth } from "../lib/useHealth";
import type { Notification, Paginated, Role } from "../types/api";
import { Logo } from "./Logo";
import { ServerBanner } from "./PublicLayout";
import { Avatar, cn } from "./ui";

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

function navFor(role: Role): NavGroup[] {
  switch (role) {
    case "patient":
      return [
        {
          label: "Your health",
          items: [
            { label: "Overview", to: "/app/overview", icon: LayoutDashboard, end: true },
            { label: "Records", to: "/app/records", icon: FolderHeart },
            { label: "Appointments", to: "/app/appointments", icon: CalendarDays },
            { label: "Consent", to: "/app/consents", icon: ShieldCheck },
            { label: "Access history", to: "/app/access-log", icon: History },
          ],
        },
        {
          label: "Account",
          items: [
            { label: "Profile", to: "/app/profile", icon: UserRound },
            { label: "Notifications", to: "/app/notifications", icon: Bell },
            { label: "Settings", to: "/app/settings", icon: Settings },
          ],
        },
      ];
    case "doctor":
      return [
        {
          label: "Clinic",
          items: [
            { label: "Today", to: "/app/doctor", icon: LayoutDashboard, end: true },
            { label: "Queue", to: "/app/queue", icon: ClipboardList },
            { label: "Patients", to: "/app/doctor/patients", icon: Users },
            { label: "Notifications", to: "/app/notifications", icon: Bell },
          ],
        },
        { label: "Account", items: [{ label: "Settings", to: "/app/settings", icon: Settings }] },
      ];
    case "nurse":
      return [
        {
          label: "Ward",
          items: [
            { label: "Today", to: "/app/nurse", icon: LayoutDashboard, end: true },
            { label: "Queue", to: "/app/queue", icon: ClipboardList },
            { label: "Patients", to: "/app/doctor/patients", icon: Users },
            { label: "Notifications", to: "/app/notifications", icon: Bell },
          ],
        },
        { label: "Account", items: [{ label: "Settings", to: "/app/settings", icon: Settings }] },
      ];
    case "hospital_admin":
      return [
        {
          label: "Hospital",
          items: [
            { label: "Overview", to: "/app/admin", icon: LayoutDashboard, end: true },
            { label: "Queue", to: "/app/queue", icon: ClipboardList },
            { label: "Appointments", to: "/app/admin/appointments", icon: CalendarDays },
            { label: "Staff", to: "/app/admin/staff", icon: Users },
            { label: "Departments", to: "/app/admin/departments", icon: Building2 },
          ],
        },
        {
          label: "Governance",
          items: [
            { label: "Audit log", to: "/app/admin/audit", icon: ScrollText },
            { label: "Enquiries", to: "/app/admin/messages", icon: Mail },
            { label: "Notifications", to: "/app/notifications", icon: Bell },
            { label: "Settings", to: "/app/settings", icon: Settings },
          ],
        },
      ];
    case "super_admin":
      return [
        {
          label: "Network",
          items: [
            { label: "Overview", to: "/app/network", icon: LayoutDashboard, end: true },
            { label: "Hospitals", to: "/app/network/hospitals", icon: Building2 },
            { label: "Staff", to: "/app/admin/staff", icon: Users },
            { label: "Appointments", to: "/app/admin/appointments", icon: CalendarDays },
          ],
        },
        {
          label: "Governance",
          items: [
            { label: "Audit log", to: "/app/admin/audit", icon: ScrollText },
            { label: "Enquiries", to: "/app/admin/messages", icon: Mail },
            { label: "Notifications", to: "/app/notifications", icon: Bell },
            { label: "Settings", to: "/app/settings", icon: Settings },
          ],
        },
      ];
  }
}

const TITLES: { match: RegExp; title: string }[] = [
  { match: /^\/app$/, title: "Overview" },
  { match: /^\/app\/records/, title: "Health records" },
  { match: /^\/app\/appointments/, title: "Appointments" },
  { match: /^\/app\/consents/, title: "Consent" },
  { match: /^\/app\/access-log/, title: "Access history" },
  { match: /^\/app\/profile/, title: "Profile" },
  { match: /^\/app\/notifications/, title: "Notifications" },
  { match: /^\/app\/settings/, title: "Settings" },
  { match: /^\/app\/doctor\/patients\/.+/, title: "Patient record" },
  { match: /^\/app\/doctor\/patients/, title: "Patients" },
  { match: /^\/app\/doctor\/queue|^\/app\/queue/, title: "Today's queue" },
  { match: /^\/app\/doctor/, title: "Today's clinic" },
  { match: /^\/app\/nurse/, title: "Ward overview" },
  { match: /^\/app\/admin\/staff/, title: "Staff" },
  { match: /^\/app\/admin\/departments/, title: "Departments" },
  { match: /^\/app\/admin\/appointments/, title: "Appointments" },
  { match: /^\/app\/admin\/audit/, title: "Audit log" },
  { match: /^\/app\/admin\/messages/, title: "Enquiries" },
  { match: /^\/app\/admin/, title: "Hospital overview" },
  { match: /^\/app\/network\/hospitals/, title: "Hospitals" },
  { match: /^\/app\/network/, title: "Network overview" },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const health = useHealth();
  const menuRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
    setUserMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setUserMenu(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!user) return null;

  const groups = navFor(user.role);
  const title = TITLES.find((entry) => entry.match.test(location.pathname))?.title ?? "Workspace";

  const onSignOut = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-white">
      <a
        href="#app-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[90] focus:rounded-[3px] focus:bg-navy focus:px-4 focus:py-2 focus:text-[12px] focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-ink/50 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-grey-line bg-white transition-transform duration-200 ease-out lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Workspace navigation"
      >
        <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-grey-line px-5">
          <Logo small />
          <button
            type="button"
            className="rounded p-1 text-grey hover:bg-blue-tint lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-grey-line px-5 py-4">
          <p className="eyebrow text-grey-light">Signed in as</p>
          <p className="mt-1.5 truncate text-[13px] font-bold text-navy">{user.full_name}</p>
          <p className="mt-0.5 text-[11px] text-grey">{roleLabel(user.role)}</p>
          {user.hospital_name && <p className="mt-0.5 truncate text-[11px] text-grey-light">{user.hospital_name}</p>}
        </div>

        <nav className="scroll-thin flex-1 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group.label} className="mb-6">
              <p className="eyebrow px-2 pb-2 text-grey-light">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            "relative flex items-center gap-3 rounded-[3px] px-2.5 py-2.5 text-[13px] font-semibold transition-colors duration-150",
                            isActive
                              ? "bg-blue-pale text-navy before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:bg-blue"
                              : "text-grey hover:bg-blue-tint hover:text-navy",
                          )
                        }
                      >
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                        {item.label}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-grey-line p-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-3 rounded-[3px] px-2.5 py-2.5 text-[13px] font-semibold text-grey transition-colors duration-150 hover:bg-blue-tint hover:text-navy"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" strokeWidth={1.6} />
            Sign out
          </button>
          <p className="mt-2 px-2.5 text-[10px] leading-relaxed text-grey-light">
            Every access is recorded in the audit trail.
          </p>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-grey-line bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-[3px] border border-grey-line p-2 text-navy hover:bg-blue-tint lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              aria-expanded={drawerOpen}
            >
              <Menu aria-hidden="true" className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-grey-light">MediConnect</p>
              <h1 className="truncate text-[15px] font-bold tracking-[-0.01em] text-navy">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <span
              className="hidden items-center gap-2 rounded-[3px] border border-grey-line px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-grey sm:flex"
              title={health.data?.status === "ok" ? "API and database reachable" : "Checking API connection"}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  health.data?.status === "ok" ? "bg-green" : health.isError ? "bg-red" : "bg-amber",
                )}
              />
              {health.data?.status === "ok" ? "API online" : health.isError ? "API offline" : "Checking"}
            </span>

            <NotificationBell />

            <div className="relative" ref={avatarRef}>
              <button
                type="button"
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-[3px] border border-transparent p-1 transition-colors hover:border-grey-line"
                aria-haspopup="menu"
                aria-expanded={userMenu}
              >
                <Avatar name={user.full_name} size="sm" />
                <ChevronDown aria-hidden="true" className="hidden h-3.5 w-3.5 text-grey sm:block" />
                <span className="sr-only">Account menu</span>
              </button>
              {userMenu && (
                <div
                  ref={menuRef}
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] w-56 rounded-[3px] border border-grey-line bg-white py-1.5 shadow-lift"
                >
                  <div className="border-b border-grey-line px-3.5 pb-2.5 pt-1.5">
                    <p className="truncate text-[13px] font-bold text-navy">{user.full_name}</p>
                    <p className="truncate text-[11px] text-grey">{user.email}</p>
                  </div>
                  <Link
                    to={homeForRole(user.role)}
                    role="menuitem"
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-[12px] font-semibold text-grey hover:bg-blue-tint hover:text-navy"
                  >
                    <LayoutDashboard aria-hidden="true" className="h-4 w-4" /> Overview
                  </Link>
                  <Link
                    to="/app/settings"
                    role="menuitem"
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-[12px] font-semibold text-grey hover:bg-blue-tint hover:text-navy"
                  >
                    <Settings aria-hidden="true" className="h-4 w-4" /> Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onSignOut}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[12px] font-semibold text-grey hover:bg-blue-tint hover:text-navy"
                  >
                    <LogOut aria-hidden="true" className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <ServerBanner />

        <main id="app-main" className="mx-auto w-full max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const unread = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => (await api.get<{ unread: number }>("/notifications/unread-count/")).data.unread,
    refetchInterval: 60000,
  });

  const recent = useQuery({
    queryKey: ["notifications", "recent"],
    queryFn: async () => (await api.get<Paginated<Notification>>("/notifications/?page_size=6")).data,
    enabled: open,
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => api.post(`/notifications/${id}/read/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-[3px] border border-grey-line p-2 text-navy transition-colors hover:bg-blue-tint"
        aria-label={`Notifications${unread.data ? `, ${unread.data} unread` : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell aria-hidden="true" className="h-4 w-4" strokeWidth={1.7} />
        {!!unread.data && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue px-1 text-[9px] font-bold text-white">
            {unread.data > 9 ? "9+" : unread.data}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+8px)] w-[min(92vw,360px)] rounded-[3px] border border-grey-line bg-white shadow-lift"
        >
          <div className="flex items-center justify-between border-b border-grey-line px-4 py-3">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-navy">Notifications</p>
            <Link to="/app/notifications" onClick={() => setOpen(false)} className="text-[11px] font-semibold text-blue hover:underline">
              View all
            </Link>
          </div>
          <div className="max-h-[320px] overflow-y-auto">
            {recent.isLoading && <p className="px-4 py-6 text-[12px] text-grey">Loading notifications…</p>}
            {recent.isError && (
              <p className="px-4 py-6 text-[12px] text-red">{errorDetail(recent.error)}</p>
            )}
            {recent.data?.results.length === 0 && (
              <p className="px-4 py-6 text-[12px] text-grey">No notifications yet.</p>
            )}
            {recent.data?.results.map((notification) => (
              <Link
                key={notification.id}
                to={notification.link || "/app/notifications"}
                onClick={() => {
                  if (!notification.is_read) markRead.mutate(notification.id);
                  setOpen(false);
                }}
                className="block border-b border-grey-line/60 px-4 py-3 transition-colors last:border-b-0 hover:bg-blue-tint"
              >
                <div className="flex items-start gap-2">
                  {!notification.is_read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" />}
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold text-navy">{notification.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-grey">{notification.message}</p>
                    <p className="mt-1 text-[10px] text-grey-light">{formatRelative(notification.created_at)}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
