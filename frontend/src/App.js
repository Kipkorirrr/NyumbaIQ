import React, { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AppShell from "./components/AppShell";
import NotFound from "./pages/NotFound";
import PublicHome from "./pages/PublicHome";
import Login from "./pages/Login";
import RegisterLandlord from "./pages/RegisterLandlord";
import LandlordOperations from "./pages/LandlordOperations";
import SuperAdminOrganizations from "./pages/SuperAdminOrganizations";
import CaretakerOperations from "./pages/CaretakerOperations";
import RegisterCaretaker from "./pages/RegisterCaretaker";
import RegisterTenant from "./pages/RegisterTenant";
import TenantList from "./components/Tenants/TenantList";
import Payments from "./pages/Payments";
import Receipts from "./pages/Receipts";
import MakePayment from "./pages/MakePayment";
import MaintenanceRequest from "./pages/MaintenanceRequest";
import Notices from "./pages/Notices";
import VacateNotice from "./pages/VacateNotice";
import Profile from "./pages/Profile";
import VacateNotices from "./pages/VacateNotices";
import MaintenanceList from "./components/Maintenance/MaintenanceList";
import PaymentSuccess from "./pages/PaymentSuccess";
import { getPortalPath } from "./utils/portal";

const LandlordDashboard = lazy(() => import("./pages/LandlordDashboard"));
const SuperAdminDashboard = lazy(() => import("./pages/SuperAdminDashboard"));
const CaretakersDashboard = lazy(() => import("./pages/CaretakersDashboard"));
const TenantsDashboard = lazy(() => import("./pages/TenantsDashboard"));

const guarded = (roles, page) => (
  <ProtectedRoute allowedRoles={roles}>{page}</ProtectedRoute>
);
const lazyDashboard = Page => (
  <Suspense fallback={<div role="status">Loading dashboard…</div>}>
    <Page />
  </Suspense>
);

export default function App() {
  return (
    <AuthProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<PublicHome />} />
          <Route path="/explore" element={<PublicHome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register-landlord" element={<RegisterLandlord />} />

          <Route path="/portal/admin" element={guarded(["SUPER_ADMIN"], lazyDashboard(SuperAdminDashboard))} />
          <Route path="/portal/admin/organizations" element={guarded(["SUPER_ADMIN"], <SuperAdminOrganizations />)} />
          <Route path="/portal/landlord" element={guarded(["ORG_OWNER"], lazyDashboard(LandlordDashboard))} />
          <Route path="/portal/landlord/:section" element={guarded(["ORG_OWNER"], <LandlordOperations />)} />
          <Route path="/portal/caretaker" element={guarded(["CARETAKER"], lazyDashboard(CaretakersDashboard))} />
          <Route path="/portal/caretaker/:section" element={guarded(["CARETAKER"], <CaretakerOperations />)} />
          <Route path="/portal/tenant" element={guarded(["TENANT"], lazyDashboard(TenantsDashboard))} />

          <Route path="/admin" element={<PortalRedirect />} />
          <Route path="/dashboard" element={<PortalRedirect />} />
          <Route path="/landlord" element={<Navigate to="/portal/landlord" replace />} />
          <Route path="/caretaker" element={<Navigate to="/portal/caretaker" replace />} />
          <Route path="/tenant" element={<Navigate to="/portal/tenant" replace />} />
          <Route path="/payments" element={guarded(["tenant", "TENANT"], <Payments />)} />
          <Route path="/receipts" element={guarded(["tenant", "TENANT"], <Receipts />)} />
          <Route path="/make-payment" element={guarded(["tenant", "TENANT"], <MakePayment />)} />
          <Route path="/maintenance-request" element={guarded(["tenant", "TENANT"], <MaintenanceRequest />)} />
          <Route path="/notices" element={guarded(["tenant", "TENANT"], <Notices />)} />
          <Route path="/vacate-notice" element={guarded(["tenant", "TENANT"], <VacateNotice />)} />
          <Route path="/profile" element={guarded(["tenant", "TENANT"], <Profile />)} />
          <Route path="/payment-success" element={guarded(["tenant", "TENANT"], <PaymentSuccess />)} />
          <Route path="/vacate-notices" element={guarded(["admin", "caretaker", "ORG_OWNER", "CARETAKER", "SUPER_ADMIN"], <VacateNotices />)} />
          <Route path="/maintenance-requests" element={guarded(["admin", "caretaker", "ORG_OWNER", "CARETAKER", "SUPER_ADMIN"], <MaintenanceList />)} />
          <Route path="/register-caretaker" element={guarded(["admin", "ORG_OWNER", "SUPER_ADMIN"], <RegisterCaretaker />)} />
          <Route path="/register-tenant" element={guarded(["admin", "caretaker", "ORG_OWNER", "CARETAKER"], <RegisterTenant />)} />
          <Route path="/tenants" element={guarded(["admin", "caretaker", "ORG_OWNER", "CARETAKER", "SUPER_ADMIN"], <TenantList />)} />
          <Route path="/unauthorized" element={<PortalRedirect />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AppShell>
    </AuthProvider>
  );
}

function PortalRedirect() {
  const { user } = useAuth();
  return <Navigate to={getPortalPath(user?.role) || "/login"} replace />;
}
