import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { loadAuthState } from './store/authStore';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { BroadcastsPage } from './pages/BroadcastsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { TripsPage } from './pages/TripsPage';
import { UserDetailPage } from './pages/UserDetailPage';
import { UsersPage } from './pages/UsersPage';
import type { AdminRole } from './types/admin';

const RequireAuth: React.FC<{
  children: React.ReactElement;
  roles?: AdminRole[];
}> = ({ children, roles }) => {
  const { accessToken, admin } = loadAuthState();
  if (!accessToken || !admin) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(admin.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="trips" element={<TripsPage />} />
          <Route path="trips/:id" element={<TripDetailPage />} />
          <Route
            path="reports"
            element={
              <RequireAuth roles={['super_admin', 'moderator', 'support']}>
                <ReportsPage />
              </RequireAuth>
            }
          />
          <Route
            path="broadcasts"
            element={
              <RequireAuth roles={['super_admin', 'moderator']}>
                <BroadcastsPage />
              </RequireAuth>
            }
          />
          <Route
            path="staff"
            element={
              <RequireAuth roles={['super_admin']}>
                <StaffPage />
              </RequireAuth>
            }
          />
          <Route
            path="settings"
            element={
              <RequireAuth roles={['super_admin']}>
                <SettingsPage />
              </RequireAuth>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RequireAuth roles={['super_admin']}>
                <AuditLogsPage />
              </RequireAuth>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
