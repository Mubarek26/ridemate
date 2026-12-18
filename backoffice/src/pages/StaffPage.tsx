import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserCog } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { AvatarBadge, EmptyState, LoadingState } from '../components/ui';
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
    mutationFn: () =>
      adminApi.createStaff({ email: email.trim(), fullName: fullName.trim(), password, role }),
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Backoffice Staff &amp; Roles
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage administrator accounts and role-based access control permissions
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreate(true);
            setError(null);
          }}
          className="bo-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> Add Staff
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {staffQuery.isLoading ? (
        <LoadingState label="Loading staff directory..." />
      ) : (
        <div className="bo-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Staff Member</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Last Login</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Toggle Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffQuery.data?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-4">
                      <EmptyState icon={UserCog} title="No staff members found" />
                    </td>
                  </tr>
                ) : (
                  staffQuery.data?.map((member) => (
                    <tr key={member.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <AvatarBadge name={member.fullName} size="sm" />
                          <div>
                            <p className="font-semibold text-slate-900">{member.fullName}</p>
                            <p className="text-xs text-slate-500">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={member.role}
                          onChange={(e) =>
                            updateMutation.mutate({
                              id: member.id,
                              role: e.target.value as AdminRole,
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-emeraldBrand focus:outline-none focus:ring-2 focus:ring-emeraldBrand/20"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {member.lastLoginAt
                          ? new Date(member.lastLoginAt).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            member.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-slate-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              member.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {member.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateMutation.mutate({
                              id: member.id,
                              isActive: !member.isActive,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          {member.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Invite Admin Staff</h2>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="bo-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bo-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bo-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="bo-input"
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
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="bo-btn-primary"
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
