import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Ban, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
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
          <h1 className="text-2xl font-bold text-slate-900">Users Management</h1>
          <p className="text-sm text-slate-500">Search passengers, review trust metrics, and manage bans</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or phone..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-emeraldBrand focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFilter(f.id);
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              filter === f.id
                ? 'bg-emeraldBrand text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Trips / No-Shows</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : usersQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No matching users found
                  </td>
                </tr>
              ) : (
                usersQuery.data?.items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/users/${u.id}`}
                        className="font-semibold text-emeraldBrand hover:underline"
                      >
                        {u.fullName ?? u.phone}
                      </Link>
                      <p className="text-xs text-slate-500">{u.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {u.ratingAvg.toFixed(1)} ({u.ratingCount})
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {u.tripsCompleted} completed ·{' '}
                      <span className={u.noShowCount >= 3 ? 'font-semibold text-amber-700' : ''}>
                        {u.noShowCount} no-shows
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {u.isBanned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                            <Ban className="h-3 w-3" /> Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        )}
                        {u.isFlagged && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <ShieldAlert className="h-3 w-3" /> Flagged
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/users/${u.id}`}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                              u.isBanned
                                ? 'bg-emeraldBrand-light text-emeraldBrand-dark hover:bg-emerald-200'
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

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({usersQuery.data?.total ?? 0} total)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {banTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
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
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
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
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-emeraldBrand focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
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
                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                  banTarget.isBanned ? 'bg-emeraldBrand' : 'bg-red-600'
                }`}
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
