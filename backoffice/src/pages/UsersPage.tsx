import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Search, ShieldAlert, Star, Users, X } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { AvatarBadge, EmptyState, PaginationBar } from '../components/ui';
import { loadAuthState } from '../store/authStore';
import type { AdminUserItem } from '../types/admin';

type FilterMode = 'all' | 'flagged' | 'banned' | 'active';

export const UsersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { admin } = loadAuthState();
  const canModerate = admin?.role === 'super_admin' || admin?.role === 'moderator';

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [page, setPage] = useState(1);
  const [banTarget, setBanTarget] = useState<AdminUserItem | null>(null);
  const [banReason, setBanReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users', q, filter, page],
    queryFn: () => adminApi.listUsers({ q: q || undefined, filter, page, limit: 25 }),
  });

  const banMutation = useMutation({
    mutationFn: (payload: { id: string; isBanned: boolean; reason?: string }) =>
      adminApi.setUserBan(payload.id, { isBanned: payload.isBanned, reason: payload.reason }),
    onSuccess: () => {
      setBanTarget(null);
      setBanReason('');
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const filters: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: 'All Users' },
    { id: 'flagged', label: 'Flagged' },
    { id: 'banned', label: 'Banned' },
    { id: 'active', label: 'Active' },
  ];

  const totalPages = usersQuery.data ? Math.max(1, Math.ceil(usersQuery.data.total / 25)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users Management</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Search passengers, review trust metrics, and enforce account bans
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or phone..."
            className="bo-input py-2 pl-10 pr-9"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFilter(f.id);
              setPage(1);
            }}
            className={`rounded-xl px-4 py-1.5 text-sm font-semibold transition ${
              filter === f.id
                ? 'bg-emeraldBrand text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="bo-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5">Trips / No-Shows</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : usersQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-4">
                    <EmptyState
                      icon={Users}
                      title="No matching users found"
                      subtitle="Try clearing your search or switching status filters."
                    />
                  </td>
                </tr>
              ) : (
                usersQuery.data?.items.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <AvatarBadge name={u.fullName ?? u.phone} size="sm" />
                        <div>
                          <Link
                            to={`/users/${u.id}`}
                            className="font-semibold text-slate-900 hover:text-emeraldBrand hover:underline"
                          >
                            {u.fullName ?? u.phone}
                          </Link>
                          <p className="text-xs text-slate-500">{u.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <div className="inline-flex items-center gap-1 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>{u.ratingAvg.toFixed(1)}</span>
                        <span className="text-xs text-slate-400">({u.ratingCount})</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <span className="font-medium">{u.tripsCompleted}</span> completed ·{' '}
                      <span
                        className={
                          u.noShowCount >= 3 ? 'font-bold text-amber-700' : 'text-slate-500'
                        }
                      >
                        {u.noShowCount} no-shows
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {u.isBanned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                            <Ban className="h-3 w-3" /> Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        )}
                        {u.isFlagged && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                            <ShieldAlert className="h-3 w-3" /> Flagged
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/users/${u.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Inspect
                        </Link>
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => {
                              setBanTarget(u);
                              setBanReason('');
                            }}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              u.isBanned
                                ? 'bg-emeraldBrand-light text-emeraldBrand-dark hover:bg-emerald-200/70'
                                : 'bg-red-50 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            {u.isBanned ? 'Unban' : 'Ban'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={usersQuery.data?.total ?? 0}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>

      {banTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              {banTarget.isBanned
                ? `Unban ${banTarget.fullName ?? banTarget.phone}?`
                : `Ban ${banTarget.fullName ?? banTarget.phone}?`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {banTarget.isBanned
                ? 'This restores login and ride-matching access.'
                : 'Revokes active sessions immediately and prevents future logins.'}
            </p>
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Audit Reason
              </label>
              <textarea
                rows={3}
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder={
                  banTarget.isBanned
                    ? 'Reason for restoring account...'
                    : 'Reason for suspending user...'
                }
                className="bo-input"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={banMutation.isPending}
                onClick={() =>
                  banMutation.mutate({
                    id: banTarget.id,
                    isBanned: !banTarget.isBanned,
                    reason: banReason.trim() || undefined,
                  })
                }
                className={banTarget.isBanned ? 'bo-btn-primary' : 'bo-btn-danger'}
              >
                {banMutation.isPending
                  ? 'Saving...'
                  : banTarget.isBanned
                    ? 'Confirm Unban'
                    : 'Confirm Ban'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
