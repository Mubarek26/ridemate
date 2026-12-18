import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { AvatarBadge, EmptyState, PaginationBar } from '../components/ui';

export const AuditLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ['admin-audit-logs', page],
    queryFn: () => adminApi.listAuditLogs({ page, limit: 50 }),
  });

  const totalPages = logsQuery.data ? Math.max(1, Math.ceil(logsQuery.data.total / 50)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Immutable Audit Logs</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Every administrative action recorded with actor, target, and audit reason
        </p>
      </div>

      <div className="bo-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logsQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    Loading audit trail...
                  </td>
                </tr>
              ) : logsQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-4">
                    <EmptyState icon={Activity} title="No audit entries yet" />
                  </td>
                </tr>
              ) : (
                logsQuery.data?.items.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge
                          name={log.admin?.fullName ?? 'System'}
                          size="sm"
                          tone={log.admin ? 'emerald' : 'slate'}
                        />
                        <div>
                          <p className="font-semibold text-slate-800">
                            {log.admin?.fullName ?? 'System / API Key'}
                          </p>
                          <p className="text-slate-400">{log.admin?.email ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 ring-1 ring-inset ring-slate-200/80">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">{log.targetType}</span>:{' '}
                      <span className="font-mono text-slate-500">{log.targetId}</span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{log.reason ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={logsQuery.data?.total ?? 0}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>
    </div>
  );
};
