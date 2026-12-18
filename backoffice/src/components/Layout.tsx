import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BellRing,
  Car,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { clearAuthState, loadAuthState } from '../store/authStore';
import type { AdminRole } from '../types/admin';
import { AvatarBadge } from './ui';

interface NavItem {
  to: string;
  label: string;
  section: 'operations' | 'admin';
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: AdminRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Overview',
    section: 'operations',
    icon: LayoutDashboard,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/users',
    label: 'Users',
    section: 'operations',
    icon: Users,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/trips',
    label: 'Trips & Rides',
    section: 'operations',
    icon: Car,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/reports',
    label: 'Safety Reports',
    section: 'operations',
    icon: FileWarning,
    allowedRoles: ['super_admin', 'moderator', 'support'],
  },
  {
    to: '/broadcasts',
    label: 'Broadcasts',
    section: 'operations',
    icon: BellRing,
    allowedRoles: ['super_admin', 'moderator'],
  },
  {
    to: '/staff',
    label: 'Admin Staff',
    section: 'admin',
    icon: UserCog,
    allowedRoles: ['super_admin'],
  },
  {
    to: '/settings',
    label: 'System Settings',
    section: 'admin',
    icon: Settings,
    allowedRoles: ['super_admin'],
  },
  {
    to: '/audit-logs',
    label: 'Audit Logs',
    section: 'admin',
    icon: Activity,
    allowedRoles: ['super_admin'],
  },
];

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  moderator: 'Moderator',
  support: 'Support',
  analyst: 'Analyst',
};

export const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { admin } = loadAuthState();
  const role: AdminRole = admin?.role ?? 'analyst';
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    clearAuthState();
    navigate('/login');
  };

  const visibleItems = NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
  const operationsItems = visibleItems.filter((item) => item.section === 'operations');
  const adminItems = visibleItems.filter((item) => item.section === 'admin');
  const currentSection =
    visibleItems.find((item) => location.pathname.startsWith(item.to))?.label ?? 'Backoffice';

  const renderNavList = (items: NavItem[]) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
              isActive
                ? 'bg-emeraldBrand text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-700'
                }`}
              />
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      );
    });

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-slate-100 px-5 py-5">
        <Link
          to="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emeraldBrand-dark to-emeraldBrand text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              RideMate
            </span>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-emeraldBrand">
              Admin Console
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        <div>
          <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Operations
          </p>
          <div className="space-y-1">{renderNavList(operationsItems)}</div>
        </div>

        {adminItems.length > 0 && (
          <div>
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            <div className="space-y-1">{renderNavList(adminItems)}</div>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200/70 bg-slate-50/80 p-3">
          <AvatarBadge name={admin?.fullName ?? admin?.email} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {admin?.fullName ?? 'Administrator'}
            </p>
            <p className="truncate text-xs text-slate-500">{admin?.email}</p>
            <span className="mt-1.5 inline-block rounded-full bg-emeraldBrand-light px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emeraldBrand-dark">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="bo-btn-secondary w-full"
        >
          <LogOut className="h-4 w-4 text-slate-500" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-slate-200/90 bg-white lg:block lg:w-64">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-400">RideMate Backoffice</p>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">{currentSection}</h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Addis Ababa Live
            </span>
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 sm:flex">
              <AvatarBadge name={admin?.fullName ?? admin?.email} size="sm" />
              <span className="text-xs font-semibold text-slate-700">
                {admin?.fullName?.split(' ')[0] ?? ROLE_LABELS[role]}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
