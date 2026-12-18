import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save, SlidersHorizontal } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { LoadingState } from '../components/ui';
import type { SystemSettings } from '../types/admin';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SystemSettings | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: adminApi.getSettings,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm(settingsQuery.data);
    }
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (payload: SystemSettings) => adminApi.updateSettings(payload),
    onSuccess: (updated) => {
      setForm(updated);
      setSavedMsg('System settings saved and persisted to PostgreSQL.');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
    onError: (err) => {
      setSavedMsg(null);
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  if (settingsQuery.isLoading || !form) {
    return <LoadingState label="Loading system settings..." />;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Runtime System Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configure matching radii, quotas, OTP enforcement, and automated trust thresholds
        </p>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate(form);
        }}
        className="bo-card space-y-6 p-6"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldBrand-light text-emeraldBrand">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Matching &amp; Safety Parameters</h2>
            <p className="text-xs text-slate-500">Changes take effect immediately across new trips</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Pickup Match Radius (meters)
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              value={form.matchPickupRadiusM}
              onChange={(e) => setForm({ ...form, matchPickupRadiusM: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Destination Match Radius (meters)
            </label>
            <input
              type="number"
              min={100}
              max={15000}
              value={form.matchDestRadiusM}
              onChange={(e) => setForm({ ...form, matchDestRadiusM: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Departure Window (+/- minutes)
            </label>
            <input
              type="number"
              min={5}
              max={240}
              value={form.matchTimeWindowMinutes}
              onChange={(e) =>
                setForm({ ...form, matchTimeWindowMinutes: Number(e.target.value) })
              }
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Max Seats Per Trip
            </label>
            <input
              type="number"
              min={2}
              max={12}
              value={form.maxSeatsPerTrip}
              onChange={(e) => setForm({ ...form, maxSeatsPerTrip: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Daily Trip Creation Limit / User
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={form.tripDailyCreateLimit}
              onChange={(e) => setForm({ ...form, tripDailyCreateLimit: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Auto-Flag Max No-Shows
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.autoFlagMaxNoShows}
              onChange={(e) => setForm({ ...form, autoFlagMaxNoShows: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Auto-Flag Min Avg Rating
            </label>
            <input
              type="number"
              step="0.1"
              min={1}
              max={5}
              value={form.autoFlagMinAvg}
              onChange={(e) => setForm({ ...form, autoFlagMinAvg: Number(e.target.value) })}
              className="bo-input"
            />
          </div>
          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={form.otpRequired}
                onChange={(e) => setForm({ ...form, otpRequired: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emeraldBrand focus:ring-emeraldBrand"
              />
              Require SMS OTP on Mobile Login
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="bo-btn-primary"
        >
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
};
