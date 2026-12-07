import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { adminApi } from '../api/adminApi';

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
          <h1 className="text-2xl font-bold text-slate-900">Trips & Rides</h1>
          <p className="text-sm text-slate-500">Monitor shared trips, ride plates, fare splits, and chat transcripts</p>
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
            placeholder="Search pickup, destination, creator..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-emeraldBrand focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt || 'all'}
            type="button"
            onClick={() => {
              setStatus(opt);
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition ${
              status === opt
                ? 'bg-emeraldBrand text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {opt || 'All Statuses'}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Creator</th>
                <th className="px-4 py-3">Departure</th>
                <th className="px-4 py-3">Fare / Ride</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tripsQuery.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading trips...
                  </td>
                </tr>
              ) : tripsQuery.data?.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No matching trips
                  </td>
                </tr>
              ) : (
                tripsQuery.data?.items.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/trips/${t.id}`}
                        className="font-semibold text-emeraldBrand hover:underline"
                      >
                        {t.pickupLabel} → {t.destLabel}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {t.seatsTaken}/{t.seatsTotal} seats
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/users/${t.creator.id}`} className="text-slate-800 hover:underline">
                        {t.creator.fullName ?? t.creator.phone}
                      </Link>
                      <p className="text-xs text-slate-500">{t.creator.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {new Date(t.departAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>
                        {t.finalFareEtb ?? t.estimatedFareEtb ?? '—'} ETB
                      </div>
                      {t.plateNumber && (
                        <div className="text-slate-400">
                          {t.rideApp ?? 'Ride'} · {t.plateNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/trips/${t.id}`}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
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

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages} ({tripsQuery.data?.total ?? 0} total)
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
    </div>
  );
};
