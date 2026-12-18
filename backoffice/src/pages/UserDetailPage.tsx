import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Car, CheckCircle2, FileWarning, ShieldAlert, Star } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { AvatarBadge, EmptyState, LoadingState, StatusBadge } from '../components/ui';
import { loadAuthState } from '../store/authStore';

export const UserDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { admin } = loadAuthState();
  const canModerate = admin?.role === 'super_admin' || admin?.role === 'moderator';

  const [noShowInput, setNoShowInput] = useState<string>('');
  const [noShowReason, setNoShowReason] = useState('');
  const [showBanModal, setShowBanModal] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const userQuery = useQuery({
    queryKey: ['admin-user', id],
    queryFn: () => adminApi.getUserDetail(id!),
    enabled: Boolean(id),
  });

  const adjustMutation = useMutation({
    mutationFn: (payload: { noShowCount: number; reason: string }) =>
      adminApi.adjustNoShows(id!, payload),
    onSuccess: () => {
      setNoShowReason('');
      setNoShowInput('');
      setFeedback('No-show counter updated.');
      void queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
    },
    onError: (err) => setFeedback(getApiErrorMessage(err)),
  });

  const banMutation = useMutation({
    mutationFn: (payload: { isBanned: boolean; reason?: string }) =>
      adminApi.setUserBan(id!, payload),
    onSuccess: () => {
      setShowBanModal(false);
      setBanReason('');
      setFeedback('Account ban status updated.');
      void queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
    },
    onError: (err) => setFeedback(getApiErrorMessage(err)),
  });

  if (userQuery.isLoading) {
    return <LoadingState label="Loading user profile..." />;
  }

  if (userQuery.isError || !userQuery.data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {getApiErrorMessage(userQuery.error)}
      </div>
    );
  }

  const user = userQuery.data;

  return (
    <div className="space-y-6">
      <Link
        to="/users"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emeraldBrand hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Users
      </Link>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="bo-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <AvatarBadge name={user.fullName ?? user.phone} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {user.fullName ?? user.phone}
              </h1>
              {user.isBanned ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                  <Ban className="h-3 w-3" /> Banned
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              )}
              {user.isFlagged && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                  <ShieldAlert className="h-3 w-3" /> Flagged
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {user.phone} · Language: <span className="uppercase">{user.language}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {user.ratingAvg.toFixed(2)} ({user.ratingCount} ratings)
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                <Car className="h-3.5 w-3.5 text-emeraldBrand" />
                {user.tripsCompleted} completed
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                {user.noShowCount} no-shows
              </span>
            </div>
            {user.isBanned && user.banReason && (
              <p className="mt-2.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                Ban reason: {user.banReason}
              </p>
            )}
          </div>
        </div>

        {canModerate && (
          <button
            type="button"
            disabled={banMutation.isPending}
            onClick={() => {
              setBanReason(user.isBanned ? 'Appeal accepted' : 'Policy violation');
              setShowBanModal(true);
            }}
            className={user.isBanned ? 'bo-btn-primary' : 'bo-btn-danger'}
          >
            {user.isBanned ? 'Unban User' : 'Ban User'}
          </button>
        )}
      </div>

      {canModerate && (
        <div className="bo-card p-6">
          <h2 className="text-base font-bold text-slate-900">Adjust No-Show Counter</h2>
          <p className="mb-4 text-xs text-slate-500">
            Current no-show count: <strong className="text-slate-800">{user.noShowCount}</strong>
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="number"
              min={0}
              max={100}
              value={noShowInput}
              onChange={(e) => setNoShowInput(e.target.value)}
              placeholder={String(user.noShowCount)}
              className="bo-input sm:w-28"
            />
            <input
              type="text"
              value={noShowReason}
              onChange={(e) => setNoShowReason(e.target.value)}
              placeholder="Audit reason (e.g. driver confirmed false report)"
              className="bo-input flex-1"
            />
            <button
              type="button"
              disabled={adjustMutation.isPending || noShowInput === '' || !noShowReason.trim()}
              onClick={() =>
                adjustMutation.mutate({
                  noShowCount: Number(noShowInput),
                  reason: noShowReason.trim(),
                })
              }
              className="bo-btn-primary shrink-0"
            >
              {adjustMutation.isPending ? 'Updating...' : 'Update Counter'}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bo-card p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Created Trips ({user.createdTrips.length})
          </h2>
          {user.createdTrips.length === 0 ? (
            <EmptyState icon={Car} title="No created trips" />
          ) : (
            <div className="divide-y divide-slate-100">
              {user.createdTrips.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/trips/${t.id}`}
                      className="block truncate font-semibold text-emeraldBrand hover:underline"
                    >
                      {t.pickupLabel} → {t.destLabel}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {new Date(t.departAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bo-card p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Reports Received ({user.reportsAgainst.length})
          </h2>
          {user.reportsAgainst.length === 0 ? (
            <EmptyState icon={FileWarning} title="No reports filed against this user" />
          ) : (
            <div className="divide-y divide-slate-100">
              {user.reportsAgainst.map((r) => (
                <div key={r.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{r.reason}</span>
                    <StatusBadge status={r.status} kind="report" />
                  </div>
                  {r.details && <p className="mt-1 text-xs text-slate-600">{r.details}</p>}
                  <p className="mt-1 text-xs text-slate-400">
                    By {r.reporter.fullName ?? r.reporter.phone} ·{' '}
                    {new Date(r.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showBanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              {user.isBanned
                ? `Unban ${user.fullName ?? user.phone}?`
                : `Ban ${user.fullName ?? user.phone}?`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {user.isBanned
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
                className="bo-input"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBanModal(false)}
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={banMutation.isPending}
                onClick={() =>
                  banMutation.mutate({
                    isBanned: !user.isBanned,
                    reason: banReason.trim() || undefined,
                  })
                }
                className={user.isBanned ? 'bo-btn-primary' : 'bo-btn-danger'}
              >
                {banMutation.isPending
                  ? 'Saving...'
                  : user.isBanned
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
