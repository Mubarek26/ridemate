import React from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

export const AvatarBadge: React.FC<{
  name?: string | null;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'emerald' | 'slate';
}> = ({ name, size = 'md', tone = 'emerald' }) => {
  const initials = (name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-lg'
        : 'h-9 w-9 text-xs';

  const toneClass =
    tone === 'slate'
      ? 'bg-slate-100 text-slate-700 ring-slate-200'
      : 'bg-emeraldBrand-light text-emeraldBrand-dark ring-emeraldBrand/20';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-1 ${sizeClass} ${toneClass}`}
    >
      {initials || '?'}
    </div>
  );
};

const TRIP_STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  open: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  full: { badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  booked: { badge: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500' },
  completed: { badge: 'bg-emeraldBrand-light text-emeraldBrand-dark ring-emeraldBrand/20', dot: 'bg-emeraldBrand' },
  cancelled: { badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' },
};

const REPORT_STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  open: { badge: 'bg-red-50 text-red-700 ring-red-200', dot: 'bg-red-500' },
  investigating: { badge: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-500' },
  resolved: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  dismissed: { badge: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
};

export const StatusBadge: React.FC<{
  status: string;
  kind?: 'trip' | 'report';
}> = ({ status, kind = 'trip' }) => {
  const map = kind === 'report' ? REPORT_STATUS_STYLES : TRIP_STATUS_STYLES;
  const style = map[status] ?? {
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
};

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="bo-card flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
    <Loader2 className="h-6 w-6 animate-spin text-emeraldBrand" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
}> = ({ icon: Icon, title, subtitle }) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    {Icon && (
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="h-5 w-5" />
      </div>
    )}
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    {subtitle && <p className="mt-1 max-w-sm text-xs text-slate-500">{subtitle}</p>}
  </div>
);

export const PaginationBar: React.FC<{
  page: number;
  totalPages: number;
  totalItems: number;
  onPrev: () => void;
  onNext: () => void;
}> = ({ page, totalPages, totalItems, onPrev, onNext }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
    <span>
      Page <strong className="font-semibold text-slate-900">{page}</strong> of{' '}
      <strong className="font-semibold text-slate-900">{totalPages}</strong> ({totalItems} total)
    </span>
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={onPrev}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        Previous
      </button>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={onNext}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
);
