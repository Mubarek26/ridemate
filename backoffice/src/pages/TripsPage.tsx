import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Car, Search, X } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { AvatarBadge, EmptyState, PaginationBar, StatusBadge } from '../components/ui';

const STATUS_OPTIONS = ['', 'open', 'full', 'booked', 'completed', 'cancelled'] as const;

export const TripsPage: React.FC = () => {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>('');
  const [page, setPage] = useState(1);

  const tripsQuery = useQuery({
    queryKey: ['admin-trips', q, status, page],
    queryFn: () =>
      adminApi.listTrips({
        q: q || undefined,
        status: status || undefined,
        page,
        limit: 25,
      }),
  });

  const totalPages = tripsQuery.data ? Math.max(1, Math.ceil(tripsQuery.data.total / 25)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Trips &amp; Rides</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Monitor shared trips, ride plates, fare splits, and chat transcripts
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
            placeholder="Search pickup, destination, creator..."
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
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt || 'all'}
            type="button"
            onClick={() => {
              setStatus(opt);
              setPage(1);
            }}
            className={`rounded-xl px-4 py-1.5 text-sm font-semibold capitalize transition ${
              status === opt
                ? 'bg-emeraldBrand text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {opt || 'All Statuses'}
          </button>
        ))}
      </div>

      <div className="bo-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Route</th>
                <th className="px-5 py-3.5">Creator</th>
                <th className="px-5 py-3.5">Departure</th>
                <th className="px-5 py-3.5">Fare / Ride</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tripsQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    Loading trips...
                  </td>
                </tr>
              ) : tripsQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-4">
                    <EmptyState
                      icon={Car}
                      title="No matching trips"
                      subtitle="Adjust your search query or status filter."
                    />
                  </td>
                </tr>
              ) : (
                tripsQuery.data?.items.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/trips/${t.id}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-emeraldBrand hover:underline"
                      >
                        <span>{t.pickupLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{t.destLabel}</span>
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {t.seatsTaken}/{t.seatsTotal} seats occupied
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge name={t.creator.fullName ?? t.creator.phone} size="sm" />
                        <div>
                          <Link
                            to={`/users/${t.creator.id}`}
                            className="font-medium text-slate-800 hover:text-emeraldBrand hover:underline"
                          >
                            {t.creator.fullName ?? t.creator.phone}
                          </Link>
                          <p className="text-xs text-slate-500">{t.creator.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-600">
                      {new Date(t.departAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">
                        {t.finalFareEtb ?? t.estimatedFareEtb ?? '—'} ETB
                      </div>
                      {t.plateNumber && (
                        <div className="mt-0.5 text-slate-500">
                          {t.rideApp ?? 'Ride'} · {t.plateNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/trips/${t.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Inspect
                      </Link>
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
          totalItems={tripsQuery.data?.total ?? 0}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>
    </div>
  );
};
