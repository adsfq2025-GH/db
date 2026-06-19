import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PageLoader } from "./components/common";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Onboarding from "./pages/Onboarding";
import AuthCallback from "./pages/AuthCallback";
import PublicBooking from "./pages/PublicBooking";

import DashboardLayout from "./pages/dashboard/DashboardLayout";
import Overview from "./pages/dashboard/Overview";
import CalendarPage from "./pages/dashboard/CalendarPage";
import BookingsPage from "./pages/dashboard/BookingsPage";
import ServicesPage from "./pages/dashboard/ServicesPage";
import StaffPage from "./pages/dashboard/StaffPage";
import ClientsPage from "./pages/dashboard/ClientsPage";
import SettingsPage from "./pages/dashboard/SettingsPage";
import BillingPage from "./pages/dashboard/BillingPage";

import AdminLayout from "./pages/superadmin/AdminLayout";
import AdminOverview from "./pages/superadmin/AdminOverview";
import AdminBusinesses from "./pages/superadmin/AdminBusinesses";
import AdminBusinessDetail from "./pages/superadmin/AdminBusinessDetail";
import AdminUsers from "./pages/superadmin/AdminUsers";
import AdminUserDetail from "./pages/superadmin/AdminUserDetail";
import AdminSubscriptions from "./pages/superadmin/AdminSubscriptions";
import AdminBookings from "./pages/superadmin/AdminBookings";
import AdminEmails from "./pages/superadmin/AdminEmails";
import AdminAuditLog from "./pages/superadmin/AdminAuditLog";
import AdminSettings from "./pages/superadmin/AdminSettings";
import AdminSystem from "./pages/superadmin/AdminSystem";

function Protected({ roles, requireBusiness = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === "SUPER_ADMIN" ? "/superadmin" : "/dashboard"} replace />;
  }
  if (requireBusiness && user.role === "OWNER" && !user.business_id) {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}

function AppRoutes() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/book/:slug" element={<PublicBooking />} />
      <Route path="/onboarding" element={<Protected roles={["OWNER"]}><Onboarding /></Protected>} />

      <Route path="/dashboard" element={<Protected roles={["OWNER", "ADMIN", "STAFF"]} requireBusiness><DashboardLayout /></Protected>}>
        <Route index element={<Overview />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="billing" element={<BillingPage />} />
      </Route>

      <Route path="/superadmin" element={<Protected roles={["SUPER_ADMIN"]}><AdminLayout /></Protected>}>
        <Route index element={<AdminOverview />} />
        <Route path="businesses" element={<AdminBusinesses />} />
        <Route path="businesses/:id" element={<AdminBusinessDetail />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserDetail />} />
        <Route path="subscriptions" element={<AdminSubscriptions />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="emails" element={<AdminEmails />} />
        <Route path="audit-log" element={<AdminAuditLog />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="system" element={<AdminSystem />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" richColors />
      </BrowserRouter>
    </AuthProvider>
  );
}
