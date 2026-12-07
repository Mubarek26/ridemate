import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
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
    return <div className="py-12 text-center text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Runtime System Settings</h1>
        <p className="text-sm text-slate-500">Configure matching radii, quotas, OTP enforcement, and trust thresholds</p>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate(form);
        }}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Pickup Match Radius (meters)
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              value={form.matchPickupRadiusM}
              onChange={(e) => setForm({ ...form, matchPickupRadiusM: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Destination Match Radius (meters)
            </label>
            <input
              type="number"
              min={100}
              max={15000}
              value={form.matchDestRadiusM}
              onChange={(e) => setForm({ ...form, matchDestRadiusM: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Max Seats Per Trip
            </label>
            <input
              type="number"
              min={2}
              max={12}
              value={form.maxSeatsPerTrip}
              onChange={(e) => setForm({ ...form, maxSeatsPerTrip: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Daily Trip Creation Limit / User
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={form.tripDailyCreateLimit}
              onChange={(e) => setForm({ ...form, tripDailyCreateLimit: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Auto-Flag Max No-Shows
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.autoFlagMaxNoShows}
              onChange={(e) => setForm({ ...form, autoFlagMaxNoShows: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
              Auto-Flag Min Avg Rating
            </label>
            <input
              type="number"
              step="0.1"
              min={1}
              max={5}
              value={form.autoFlagMinAvg}
              onChange={(e) => setForm({ ...form, autoFlagMinAvg: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center pt-5">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.otpRequired}
                onChange={(e) => setForm({ ...form, otpRequired: e.target.checked })}
              />
              Require SMS OTP on Mobile Login
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-emeraldBrand px-5 py-2.5 text-sm font-semibold text-white hover:bg-emeraldBrand-dark disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
};
