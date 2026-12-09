import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { loadAuthState, saveAuthState } from '../store/authStore';

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'Trust & Safety Controls',
    description: 'Review incident reports, manage account flags, and protect riders.',
  },
  {
    icon: MapPin,
    title: 'Live Trip Oversight',
    description: 'Monitor active ride-sharing routes, occupancy, and regional metrics.',
  },
  {
    icon: Activity,
    title: 'Audited Operations',
    description: 'Every administrative action is logged with role-based permissions.',
  },
] as const;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { accessToken, admin } = loadAuthState();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (accessToken && admin) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your staff email and password.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await adminApi.login(trimmedEmail, password);
      saveAuthState({ accessToken: res.accessToken, admin: res.admin });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Brand & Operations Panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#063829] via-emeraldBrand-dark to-emeraldBrand p-12 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-amberAccent/20 blur-3xl"
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight">RideMate</span>
              <span className="block text-xs font-medium uppercase tracking-widest text-emerald-100/80">
                Backoffice Portal
              </span>
            </div>
          </div>

          <div className="mt-14 max-w-md">
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-50 ring-1 ring-white/20">
              Operations &amp; Safety Console
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white">
              Manage rides, safety, and team operations in one place.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/85">
              Centralized oversight for Ethiopia&apos;s shared mobility network—built for speed,
              accountability, and rider safety.
            </p>
          </div>

          <ul className="mt-10 space-y-5">
            {CAPABILITIES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-4 w-4 text-emerald-100" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/75">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 border-t border-white/15 pt-6 text-xs text-emerald-100/75">
          <p className="font-medium text-white/90">Authorized Staff Access Only</p>
          <p className="mt-1">
            Roles supported: Super Admin · Moderator · Support · Analyst
          </p>
        </div>
      </aside>

      {/* Right Authentication Form */}
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md">
          {/* Mobile / Tablet Header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emeraldBrand text-white shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-slate-900">RideMate Backoffice</p>
              <p className="text-xs font-medium text-slate-500">Operations &amp; Safety Console</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm sm:p-10">
            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Enter your staff credentials to access the RideMate console.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="email">
                  Staff Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@ridemate.et"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emeraldBrand focus:outline-none focus:ring-4 focus:ring-emeraldBrand/15"
                  />
                </div>
              </div>

              <div>
                <label
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                  htmlFor="password"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-emeraldBrand focus:outline-none focus:ring-4 focus:ring-emeraldBrand/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-emeraldBrand/30"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !email.trim() || !password}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emeraldBrand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emeraldBrand-dark focus:outline-none focus:ring-4 focus:ring-emeraldBrand/25 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Sign In to Backoffice</span>
                )}
              </button>
            </form>

            <div className="mt-7 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              <p>Protected by role-based access control and audit logging.</p>
              <p className="mt-1 text-slate-400">
                Need access or a password reset? Contact your Super Admin.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
