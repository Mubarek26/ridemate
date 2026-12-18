import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Car,
  CheckCircle2,
  Coins,
  FileWarning,
  MapPin,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { OsmMap } from '../components/OsmMap';
import { EmptyState, LoadingState } from '../components/ui';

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
    return <LoadingState label="Loading platform metrics..." />;
  }

  if (overviewQuery.isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {getApiErrorMessage(overviewQuery.error)}
      </div>
    );
  }

  const data = overviewQuery.data;
  if (!data) return null;

  const maxDaily = Math.max(1, ...data.dailyTrips.map((d) => d.count));
  const total14dTrips = data.dailyTrips.reduce((sum, d) => sum + d.count, 0);
  const maxRouteCount = Math.max(1, ...data.topRoutes.map((r) => r.tripsCount));

  const cards = [
    {
      label: 'Total Users',
      value: data.kpis.totalUsers.toLocaleString(),
      sub: `${data.kpis.bannedUsers} banned · ${data.kpis.flaggedUsers} flagged`,
      icon: Users,
      tone: 'text-emeraldBrand bg-emeraldBrand-light ring-emeraldBrand/15',
      to: '/users',
    },
    {
      label: 'Active Trips',
      value: data.kpis.activeTrips.toLocaleString(),
      sub: `${data.kpis.totalTrips.toLocaleString()} total created`,
      icon: Car,
      tone: 'text-blue-700 bg-blue-50 ring-blue-200/70',
      to: '/trips',
    },
    {
      label: 'Completion Rate',
      value: `${data.kpis.completionRate}%`,
      sub: `${data.kpis.completedTrips} completed · ${data.kpis.cancelledTrips} cancelled`,
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-50 ring-emerald-200/70',
      to: '/trips?status=completed',
    },
    {
      label: 'Open Safety Reports',
      value: data.kpis.openReports.toLocaleString(),
      sub: data.kpis.openReports > 0 ? 'Needs moderator triage' : 'Queue clear',
      icon: FileWarning,
      tone:
        data.kpis.openReports > 0
          ? 'text-amber-700 bg-amber-50 ring-amber-200/70'
          : 'text-slate-600 bg-slate-100 ring-slate-200',
      to: '/reports',
    },
    {
      label: 'Avg Final Fare',
      value: `${data.kpis.avgFinalFareEtb} ETB`,
      sub: 'Across completed rides',
      icon: Coins,
      tone: 'text-violet-700 bg-violet-50 ring-violet-200/70',
      to: '/trips',
    },
    {
      label: 'Flagged Accounts',
      value: data.kpis.flaggedUsers.toLocaleString(),
      sub: 'No-shows or low rating',
      icon: AlertTriangle,
      tone:
        data.kpis.flaggedUsers > 0
          ? 'text-red-700 bg-red-50 ring-red-200/70'
          : 'text-slate-600 bg-slate-100 ring-slate-200',
      to: '/users',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Platform Overview</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Live RideMate operations, corridor demand, and safety metrics across Addis Ababa
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void overviewQuery.refetch();
            void hotspotsQuery.refetch();
          }}
          disabled={overviewQuery.isFetching}
          className="bo-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${overviewQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="bo-card group p-5 transition-all hover:-translate-y-0.5 hover:border-emeraldBrand/40 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-500">{card.sub}</p>
                </div>
                <div className={`rounded-xl p-3 ring-1 ${card.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Daily Trips Bar Chart */}
        <div className="bo-card p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <TrendingUp className="h-4 w-4 text-emeraldBrand" />
                Trips Created (Last 14 Days)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">Daily trip creation volume</p>
            </div>
            <span className="rounded-full bg-emeraldBrand-light px-3 py-1 text-xs font-bold text-emeraldBrand-dark">
              {total14dTrips} trips
            </span>
          </div>

          {data.dailyTrips.length === 0 ? (
            <EmptyState
              icon={Car}
              title="No trips recorded in the past 14 days"
              subtitle="Daily volume bars will appear as riders publish trips."
            />
          ) : (
            <div className="relative pt-4">
              <div className="pointer-events-none absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between">
                <div className="border-b border-dashed border-slate-200/80" />
                <div className="border-b border-dashed border-slate-200/80" />
                <div className="border-b border-slate-200" />
              </div>

              <div className="relative flex h-48 items-end gap-2">
                {data.dailyTrips.map((d) => {
                  const heightPct = Math.max(8, Math.round((d.count / maxDaily) * 100));
                  return (
                    <div
                      key={d.day}
                      className="group flex flex-1 flex-col items-center gap-1.5"
                      title={`${d.day}: ${d.count} trips`}
                    >
                      <span className="text-[11px] font-semibold text-slate-600 transition group-hover:text-emeraldBrand-dark">
                        {d.count}
                      </span>
                      <div className="flex h-32 w-full items-end justify-center">
                        <div
                          className="w-full max-w-[28px] rounded-t-lg bg-gradient-to-t from-emeraldBrand to-emerald-500 shadow-sm transition-all group-hover:from-emeraldBrand-dark group-hover:to-emeraldBrand"
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-slate-400">{d.day.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Top Corridors */}
        <div className="bo-card p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Top Corridors</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Most frequent pickup to drop-off pairs
              </p>
            </div>
            <Link
              to="/trips"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emeraldBrand hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.topRoutes.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No route history yet"
              subtitle="Frequent corridors will rank here once trips are created."
            />
          ) : (
            <div className="space-y-3">
              {data.topRoutes.map((route, idx) => {
                const widthPct = Math.max(10, Math.round((route.tripsCount / maxRouteCount) * 100));
                return (
                  <div
                    key={`${route.pickupLabel}-${route.destLabel}-${idx}`}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emeraldBrand-light text-xs font-bold text-emeraldBrand-dark">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{route.pickupLabel}</p>
                          <p className="truncate text-xs text-slate-500">to {route.destLabel}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-emeraldBrand-dark ring-1 ring-slate-200">
                        {route.tripsCount} trips
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className="h-full rounded-full bg-emeraldBrand"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Hotspots Map */}
      <div className="bo-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emeraldBrand-light text-emeraldBrand">
              <MapPin className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Addis Ababa Pickup Hotspots</h2>
              <p className="text-xs text-slate-500">Clustered pickup locations across recent trips</p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {(hotspotsQuery.data ?? []).length} hotspot clusters
          </span>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <OsmMap hotspots={hotspotsQuery.data ?? []} heightClassName="h-80" />
        </div>
      </div>
    </div>
  );
};
