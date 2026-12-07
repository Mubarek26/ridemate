export type AdminRole = 'super_admin' | 'moderator' | 'support' | 'analyst';

export type ReportStatus = 'open' | 'investigating' | 'resolved' | 'dismissed';

export interface AdminProfile {
  id: string | null;
  email: string;
  fullName: string;
  role: AdminRole;
}

export interface AuthState {
  accessToken: string | null;
  admin: AdminProfile | null;
}

const STORAGE_KEY = 'ridemate_admin_session_v1';

export function loadAuthState(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { accessToken: null, admin: null };
    }
    const parsed = JSON.parse(raw) as AuthState;
    if (!parsed.accessToken || !parsed.admin) {
      return { accessToken: null, admin: null };
    }
    return parsed;
  } catch {
    return { accessToken: null, admin: null };
  }
}

export function saveAuthState(state: AuthState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearAuthState(): void {
  localStorage.removeItem(STORAGE_KEY);
}
