import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { loadAuthState } from '../store/authStore';

export const UserDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { admin } = loadAuthState();
  const canModerate = admin?.role === 'super_admin' || admin?.role === 'moderator';

  const [noShowInput, setNoShowInput] = useState<string>('');
  const [noShowReason, setNoShowReason] = useState('');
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
      setFeedback('No-show counter updated.');
      void queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
    },
    onError: (err) => setFeedback(getApiErrorMessage(err)),
  });

  const banMutation = useMutation({
    mutationFn: (payload: { isBanned: boolean; reason?: string }) =>
      adminApi.setUserBan(id!, payload),
    onSuccess: () => {
      setFeedback('Account ban status updated.');
      void queryClient.invalidateQueries({ queryKey: ['admin-user', id] });
    },
    onError: (err) => setFeedback(getApiErrorMessage(err)),
  });

  if (userQuery.isLoading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading user profile...</div>;
  }

  if (userQuery.isError || !userQuery.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {getApiErrorMessage(userQuery.error)}
      </div>
    );
  }

  const user = userQuery.data;

  return (
    <div className="space-y-6">
      <Link
        to="/users"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emeraldBrand hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Users
      </Link>

      {feedback && (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700">
          {feedback}
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{user.fullName ?? user.phone}</h1>
            {user.isBanned ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                <Ban className="h-3 w-3" /> Banned
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" /> Active
              </span>
            )}
            {user.isFlagged && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Flagged
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {user.phone} · Language: {user.language} · Rating: {user.ratingAvg.toFixed(2)} ({user.ratingCount})
          </p>
          {user.isBanned && user.banReason && (
            <p className="mt-2 text-xs font-medium text-red-700">Ban reason: {user.banReason}</p>
          )}
        </div>

        {canModerate && (
          <button
            type="button"
            disabled={banMutation.isPending}
            onClick={() => {
              const reason = window.prompt(
                user.isBanned ? 'Reason for unbanning user:' : 'Reason for banning user:',
                user.isBanned ? 'Appeal accepted' : 'Policy violation',
              );
              if (reason !== null) {
                banMutation.mutate({ isBanned: !user.isBanned, reason });
              }
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
              user.isBanned ? 'bg-emeraldBrand' : 'bg-red-600'
            }`}
          >
            {user.isBanned ? 'Unban User' : 'Ban User'}
          </button>
        )}
      </div>

      {canModerate && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Adjust No-Show Counter</h2>
          <p className="mb-3 text-xs text-slate-500">
            Current no-show count: <strong>{user.noShowCount}</strong>
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="number"
              min={0}
              max={100}
              value={noShowInput}
              onChange={(e) => setNoShowInput(e.target.value)}
              placeholder={String(user.noShowCount)}
              className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={noShowReason}
              onChange={(e) => setNoShowReason(e.target.value)}
              placeholder="Audit reason (e.g. driver confirmed false report)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="rounded-lg bg-emeraldBrand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Update Counter
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Created Trips ({user.createdTrips.length})
          </h2>
          {user.createdTrips.length === 0 ? (
            <p className="text-sm text-slate-400">No created trips</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {user.createdTrips.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-2">
                    <Link
                      to={`/trips/${t.id}`}
                      className="block truncate font-medium text-emeraldBrand hover:underline"
                    >
                      {t.pickupLabel} → {t.destLabel}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {new Date(t.departAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Reports Received ({user.reportsAgainst.length})
          </h2>
          {user.reportsAgainst.length === 0 ? (
            <p className="text-sm text-slate-400">No reports filed against this user</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {user.reportsAgainst.map((r) => (
                <div key={r.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{r.reason}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      {r.status}
                    </span>
                  </div>
                  {r.details && <p className="mt-1 text-xs text-slate-600">{r.details}</p>}
                  <p className="mt-1 text-xs text-slate-400">
                    By {r.reporter.fullName ?? r.reporter.phone} · {new Date(r.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
