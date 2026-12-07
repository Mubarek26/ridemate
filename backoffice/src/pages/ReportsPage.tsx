import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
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
        <h1 className="text-2xl font-bold text-slate-900">Safety Reports Queue</h1>
        <p className="text-sm text-slate-500">Triage rider complaints, record resolution notes, and enforce bans</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id || 'all'}
            type="button"
            onClick={() => {
              setStatusFilter(tab.id);
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              statusFilter === tab.id
                ? 'bg-emeraldBrand text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reason & Details</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Reported User</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportsQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading reports...
                  </td>
                </tr>
              ) : reportsQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No reports in this queue
                  </td>
                </tr>
              ) : (
                reportsQuery.data?.items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{r.reason}</p>
                      {r.details && <p className="mt-0.5 text-xs text-slate-600">{r.details}</p>}
                      {r.tripId && (
                        <Link
                          to={`/trips/${r.tripId}`}
                          className="mt-1 inline-block text-xs font-medium text-emeraldBrand hover:underline"
                        >
                          Inspect Trip →
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link to={`/users/${r.reporter.id}`} className="font-medium text-slate-800 hover:underline">
                        {r.reporter.fullName ?? r.reporter.phone}
                      </Link>
                      <p className="text-slate-500">{r.reporter.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Link
                        to={`/users/${r.reportedUser.id}`}
                        className="font-medium text-slate-800 hover:underline"
                      >
                        {r.reportedUser.fullName ?? r.reportedUser.phone}
                      </Link>
                      <p className="text-slate-500">{r.reportedUser.phone}</p>
                      {r.reportedUser.isBanned && (
                        <span className="mt-0.5 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                          Banned
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-amber-800">
                        {r.status}
                      </span>
                      {r.assignedTo && (
                        <p className="mt-1 text-[11px] text-slate-400">{r.assignedTo.fullName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openTriage(r)}
                        className="rounded-md bg-emeraldBrand-light px-3 py-1.5 text-xs font-semibold text-emeraldBrand-dark hover:bg-emerald-200"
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

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({reportsQuery.data?.total ?? 0} total)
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

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Triage Safety Report</h2>
            <p className="mt-1 text-xs text-slate-500">
              Reported user:{' '}
              <strong>{selected.reportedUser.fullName ?? selected.reportedUser.phone}</strong> (
              {selected.reason})
            </p>

            {error && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Target Status
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Resolution Note
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Investigation findings and action taken..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              {canBan && !selected.reportedUser.isBanned && (
                <label className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <input
                    type="checkbox"
                    checked={banUser}
                    onChange={(e) => setBanUser(e.target.checked)}
                  />
                  <span>
                    Also ban {selected.reportedUser.fullName ?? selected.reportedUser.phone}{' '}
                    immediately
                  </span>
                </label>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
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
                className="rounded-lg bg-emeraldBrand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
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
