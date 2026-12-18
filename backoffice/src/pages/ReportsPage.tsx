import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FileWarning } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { AvatarBadge, EmptyState, PaginationBar, StatusBadge } from '../components/ui';
import { loadAuthState } from '../store/authStore';
import type { AdminReportItem, ReportStatus } from '../types/admin';

const STATUS_TABS: Array<{ id: ReportStatus | ''; label: string }> = [
  { id: 'open', label: 'Open' },
  { id: 'investigating', label: 'Investigating' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'dismissed', label: 'Dismissed' },
  { id: '', label: 'All Reports' },
];

export const ReportsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { admin } = loadAuthState();
  const canBan = admin?.role === 'super_admin' || admin?.role === 'moderator';

  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('open');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminReportItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ReportStatus>('resolved');
  const [note, setNote] = useState('');
  const [banUser, setBanUser] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reportsQuery = useQuery({
    queryKey: ['admin-reports', statusFilter, page],
    queryFn: () => adminApi.listReports({ status: statusFilter, page, limit: 25 }),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      status: ReportStatus;
      resolutionNote?: string;
      banReportedUser?: boolean;
    }) =>
      adminApi.updateReport(payload.id, {
        status: payload.status,
        resolutionNote: payload.resolutionNote,
        banReportedUser: payload.banReportedUser,
      }),
    onSuccess: () => {
      setSelected(null);
      setNote('');
      setBanUser(false);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const openTriage = (item: AdminReportItem) => {
    setSelected(item);
    setNextStatus(item.status === 'open' ? 'investigating' : 'resolved');
    setNote(item.resolutionNote ?? '');
    setBanUser(false);
    setError(null);
  };

  const totalPages = reportsQuery.data ? Math.max(1, Math.ceil(reportsQuery.data.total / 25)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Safety Reports Queue</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Triage rider complaints, record resolution notes, and enforce bans
        </p>
      </div>

      <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id || 'all'}
            type="button"
            onClick={() => {
              setStatusFilter(tab.id);
              setPage(1);
            }}
            className={`rounded-xl px-4 py-1.5 text-sm font-semibold transition ${
              statusFilter === tab.id
                ? 'bg-emeraldBrand text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bo-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Reason &amp; Details</th>
                <th className="px-5 py-3.5">Reporter</th>
                <th className="px-5 py-3.5">Reported User</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportsQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    Loading reports...
                  </td>
                </tr>
              ) : reportsQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-4">
                    <EmptyState
                      icon={FileWarning}
                      title="No reports in this queue"
                      subtitle="Safety reports matching this status will appear here."
                    />
                  </td>
                </tr>
              ) : (
                reportsQuery.data?.items.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{r.reason}</p>
                      {r.details && <p className="mt-0.5 text-xs text-slate-600">{r.details}</p>}
                      {r.tripId && (
                        <Link
                          to={`/trips/${r.tripId}`}
                          className="mt-1 inline-block text-xs font-semibold text-emeraldBrand hover:underline"
                        >
                          Inspect Trip →
                        </Link>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge
                          name={r.reporter.fullName ?? r.reporter.phone}
                          size="sm"
                          tone="slate"
                        />
                        <div>
                          <Link
                            to={`/users/${r.reporter.id}`}
                            className="font-semibold text-slate-800 hover:text-emeraldBrand hover:underline"
                          >
                            {r.reporter.fullName ?? r.reporter.phone}
                          </Link>
                          <p className="text-slate-500">{r.reporter.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge name={r.reportedUser.fullName ?? r.reportedUser.phone} size="sm" />
                        <div>
                          <Link
                            to={`/users/${r.reportedUser.id}`}
                            className="font-semibold text-slate-800 hover:text-emeraldBrand hover:underline"
                          >
                            {r.reportedUser.fullName ?? r.reportedUser.phone}
                          </Link>
                          <p className="text-slate-500">{r.reportedUser.phone}</p>
                          {r.reportedUser.isBanned && (
                            <span className="mt-0.5 inline-block rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                              Banned
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={r.status} kind="report" />
                      {r.assignedTo && (
                        <p className="mt-1 text-[11px] text-slate-400">{r.assignedTo.fullName}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openTriage(r)}
                        className="rounded-lg bg-emeraldBrand-light px-3 py-1.5 text-xs font-semibold text-emeraldBrand-dark transition hover:bg-emerald-200/70"
                      >
                        Triage
                      </button>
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
          totalItems={reportsQuery.data?.total ?? 0}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">Triage Safety Report</h2>
            <p className="mt-1 text-xs text-slate-500">
              Reported user:{' '}
              <strong className="text-slate-800">
                {selected.reportedUser.fullName ?? selected.reportedUser.phone}
              </strong>{' '}
              ({selected.reason})
            </p>

            {error && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Target Status
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                  className="bo-input"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Resolution Note
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Investigation findings and action taken..."
                  className="bo-input"
                />
              </div>

              {canBan && !selected.reportedUser.isBanned && (
                <label className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800">
                  <input
                    type="checkbox"
                    checked={banUser}
                    onChange={(e) => setBanUser(e.target.checked)}
                    className="h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500"
                  />
                  <span>
                    Also ban {selected.reportedUser.fullName ?? selected.reportedUser.phone}{' '}
                    immediately
                  </span>
                </label>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() =>
                  updateMutation.mutate({
                    id: selected.id,
                    status: nextStatus,
                    resolutionNote: note.trim() || undefined,
                    banReportedUser: banUser,
                  })
                }
                className="bo-btn-primary"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Triage'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
