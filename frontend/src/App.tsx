import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import { useAuth } from './store/auth';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import CreateTenantPage from './pages/CreateTenantPage';
import MemberFormPage from './pages/MemberFormPage';
import DashboardPage from './pages/DashboardPage';
import RoomsPage from './pages/RoomsPage';
import ShiftsPage from './pages/ShiftsPage';
import PlansPage from './pages/PlansPage';
import MembersPage from './pages/MembersPage';
import EnquiriesPage from './pages/EnquiriesPage';
import MemberProfilePage from './pages/MemberProfilePage';
import AllocatePage from './pages/AllocatePage';
import ExpensesPage from './pages/ExpensesPage';
import DuesPage from './pages/DuesPage';
import GalleryPage from './pages/GalleryPage';
import PublicPageSettingsPage from './pages/PublicPageSettingsPage';
import ProfilePage from './pages/ProfilePage';
import AdminComplianceListPage from './pages/AdminComplianceListPage';
import AdminComplianceDetailPage from './pages/AdminComplianceDetailPage';
import PublicPage from './pages/PublicPage';
import NotificationsPage from './pages/NotificationsPage';
import AuditPage from './pages/AuditPage';

const ROLE_SUPER_ADMIN = 'ROLE_SUPER_ADMIN';
const ROLE_OWNER = 'ROLE_OWNER';

function RequireAuth({ children, role }: { children: ReactElement; role?: string }) {
  const session = useAuth((s) => s.session);
  const hasRole = useAuth((s) => s.hasRole);
  if (!session) return <Navigate to="/login" replace />;
  if (role && !hasRole(role)) return <Navigate to="/" replace />;
  return children;
}

/** Send each role to its landing page. */
function Home() {
  const hasRole = useAuth((s) => s.hasRole);
  if (hasRole(ROLE_SUPER_ADMIN)) return <Navigate to="/admin/tenants" replace />;
  if (hasRole(ROLE_OWNER)) return <Navigate to="/dashboard" replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {/* Public, unauthenticated library page */}
      <Route path="/p/:slug" element={<PublicPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route
          path="/admin/tenants"
          element={
            <RequireAuth role={ROLE_SUPER_ADMIN}>
              <CreateTenantPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/compliance"
          element={
            <RequireAuth role={ROLE_SUPER_ADMIN}>
              <AdminComplianceListPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/compliance/:tenantId"
          element={
            <RequireAuth role={ROLE_SUPER_ADMIN}>
              <AdminComplianceDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/allocate"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <AllocatePage />
            </RequireAuth>
          }
        />
        <Route
          path="/expenses"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <ExpensesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/dues"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <DuesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/gallery"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <GalleryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/public-page"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <PublicPageSettingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/enquiries"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <EnquiriesPage />
            </RequireAuth>
          }
        />
        <Route path="/leads" element={<Navigate to="/enquiries" replace />} />
        <Route
          path="/notifications"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <NotificationsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/audit"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <AuditPage />
            </RequireAuth>
          }
        />
        <Route
          path="/members"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <MembersPage />
            </RequireAuth>
          }
        />
        <Route
          path="/members/new"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <MemberFormPage />
            </RequireAuth>
          }
        />
        <Route
          path="/members/:id"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <MemberProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/rooms"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <RoomsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/shifts"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <ShiftsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/plans"
          element={
            <RequireAuth role={ROLE_OWNER}>
              <PlansPage />
            </RequireAuth>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
