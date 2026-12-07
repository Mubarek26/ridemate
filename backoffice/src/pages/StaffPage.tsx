import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import type { AdminRole } from '../types/admin';

const ROLES: AdminRole[] = ['super_admin', 'moderator', 'support', 'analyst'];

export const StaffPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('moderator');
  const [error, setError] = useState<string | null>(null);

  const staffQuery = useQuery({
    queryKey: ['admin-staff'],
    queryFn: adminApi.listStaff,
  });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createStaff({ email: email.trim(), fullName: fullName.trim(), password, role }),
    onSuccess: () => {
      setShowCreate(false);
      setEmail('');
      setFullName('');
      setPassword('');
      setRole('moderator');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; role?: AdminRole; isActive?: boolean }) =>
      adminApi.updateStaff(payload.id, { role: payload.role, isActive: payload.isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Backoffice Staff & Roles</h1>
          <p className="text-sm text-slate-500">Manage administrator accounts and RBAC permissions</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreate(true);
            setError(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-emeraldBrand px-4 py-2 text-sm font-semibold text-white hover:bg-emeraldBrand-dark"
        >
          <Plus className="h-4 w-4" /> Add Staff
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Staff Member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Toggle Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staffQuery.data?.map((member) => (
              <tr key={member.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-800">{member.fullName}</p>
                  <p className="text-xs text-slate-500">{member.email}</p>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={member.role}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: member.id,
                        role: e.target.value as AdminRole,
                      })
                    }
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {member.lastLoginAt ? new Date(member.lastLoginAt).toLocaleString() : 'Never'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      member.isActive
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {member.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      updateMutation.mutate({
                        id: member.id,
                        isActive: !member.isActive,
                      })
                    }
                    className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {member.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Invite Admin Staff</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-lg bg-emeraldBrand px-4 py-2 text-sm font-semibold text-white"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Staff'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
