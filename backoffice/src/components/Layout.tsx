import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BellRing,
  Car,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  UserCog,
  Users,
} from 'lucide-react';
import { clearAuthState, loadAuthState } from '../store/authStore';
import type { AdminRole } from '../types/admin';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: AdminRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/users',
    label: 'Users',
    icon: Users,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/trips',
    label: 'Trips & Rides',
    icon: Car,
    allowedRoles: ['super_admin', 'moderator', 'support', 'analyst'],
  },
  {
    to: '/reports',
    label: 'Safety Reports',
    icon: FileWarning,
    allowedRoles: ['super_admin', 'moderator', 'support'],
  },
  {
    to: '/broadcasts',
    label: 'Broadcasts',
    icon: BellRing,
    allowedRoles: ['super_admin', 'moderator'],
  },
  {
    to: '/staff',
    label: 'Admin Staff',
    icon: UserCog,
    allowedRoles: ['super_admin'],
  },
  {
    to: '/settings',
    label: 'System Settings',
    icon: Settings,
    allowedRoles: ['super_admin'],
  },
  {
    to: '/audit-logs',
    label: 'Audit Logs',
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
  const { admin } = loadAuthState();
  const role: AdminRole = admin?.role ?? 'analyst';

  const handleLogout = () => {
    clearAuthState();
    navigate('/login');
  };

  const visibleItems = NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldBrand text-white">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <Link to="/dashboard" className="text-base font-bold text-slate-900">
              RideMate
            </Link>
            <p className="text-xs font-medium text-emeraldBrand">Backoffice Admin</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emeraldBrand-light text-emeraldBrand-dark'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 rounded-lg bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {admin?.fullName ?? 'Administrator'}
            </p>
            <p className="truncate text-xs text-slate-500">{admin?.email}</p>
            <span className="mt-2 inline-block rounded-full bg-emeraldBrand-light px-2.5 py-0.5 text-[11px] font-semibold text-emeraldBrand-dark">
              {ROLE_LABELS[role]}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
