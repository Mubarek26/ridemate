import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Coins,
  FileWarning,
  MapPin,
  Users,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { OsmMap } from '../components/OsmMap';

export const DashboardPage: React.FC = () => {
  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
  });

  const hotspotsQuery = useQuery({
    queryKey: ['admin-hotspots'],
    queryFn: adminApi.getHotspots,
  });

  if (overviewQuery.isLoading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading dashboard metrics...</div>;
  }

  if (overviewQuery.isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {getApiErrorMessage(overviewQuery.error)}
      </div>
    );
  }

  const data = overviewQuery.data;
  if (!data) return null;

  const maxDaily = Math.max(1, ...data.dailyTrips.map((d) => d.count));

  const cards = [
    {
      label: 'Total Users',
      value: data.kpis.totalUsers,
      sub: `${data.kpis.bannedUsers} banned · ${data.kpis.flaggedUsers} flagged`,
      icon: Users,
      tone: 'text-emeraldBrand bg-emeraldBrand-light',
    },
    {
      label: 'Active Trips',
      value: data.kpis.activeTrips,
      sub: `${data.kpis.totalTrips} total created`,
      icon: Car,
      tone: 'text-blue-700 bg-blue-50',
    },
    {
      label: 'Completion Rate',
      value: `${data.kpis.completionRate}%`,
      sub: `${data.kpis.completedTrips} completed · ${data.kpis.cancelledTrips} cancelled`,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Open Safety Reports',
      value: data.kpis.openReports,
      sub: 'Needs triage',
      icon: FileWarning,
      tone: data.kpis.openReports > 0 ? 'text-amber-700 bg-amber-50' : 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Avg Final Fare',
      value: `${data.kpis.avgFinalFareEtb} ETB`,
      sub: 'Completed rides',
      icon: Coins,
      tone: 'text-purple-700 bg-purple-50',
    },
    {
      label: 'Flagged Accounts',
      value: data.kpis.flaggedUsers,
      sub: 'No-shows or low rating',
      icon: AlertTriangle,
      tone: data.kpis.flaggedUsers > 0 ? 'text-red-700 bg-red-50' : 'text-slate-700 bg-slate-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Overview</h1>
        <p className="text-sm text-slate-500">Live RideMate metrics across Addis Ababa</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
                  <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
                </div>
                <div className={`rounded-lg p-2.5 ${card.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Trips Created (Last 14 Days)</h2>
          <p className="mb-4 text-xs text-slate-500">Daily trip creation volume</p>
          {data.dailyTrips.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No trips recorded in the past 14 days
            </div>
          ) : (
            <div className="flex h-48 items-end gap-2 pt-4">
              {data.dailyTrips.map((d) => {
                const heightPct = Math.max(8, Math.round((d.count / maxDaily) * 100));
                return (
                  <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-600">{d.count}</span>
                    <div className="flex h-32 w-full items-end justify-center">
                      <div
                        className="w-full max-w-[28px] rounded-t-md bg-emeraldBrand transition-all"
                        style={{ height: `${heightPct}%` }}
                        title={`${d.day}: ${d.count} trips`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400">{d.day.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Top Corridors</h2>
          <p className="mb-4 text-xs text-slate-500">Most frequent pickup to drop-off pairs</p>
          {data.topRoutes.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No route history yet</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.topRoutes.map((route, idx) => (
                <div key={`${route.pickupLabel}-${route.destLabel}-${idx}`} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-medium text-slate-800">{route.pickupLabel}</p>
                    <p className="truncate text-xs text-slate-500">to {route.destLabel}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emeraldBrand-light px-2.5 py-0.5 text-xs font-semibold text-emeraldBrand-dark">
                    {route.tripsCount} trips
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-emeraldBrand" />
          <h2 className="text-base font-semibold text-slate-900">Addis Ababa Pickup Hotspots</h2>
        </div>
        <OsmMap hotspots={hotspotsQuery.data ?? []} heightClassName="h-80" />
      </div>
    </div>
  );
};
