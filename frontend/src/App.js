import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import CaretakersDashboard from "./pages/CaretakersDashboard";
import TenantsDashboard from "./pages/TenantsDashboard";
import RegisterCaretaker from "./pages/RegisterCaretaker";
import RegisterTenant from "./pages/RegisterTenant";
import TenantList from "./components/Tenants/TenantList";
// 🧾 Tenant feature pages
import Payments from "./pages/Payments";
import Receipts from "./pages/Receipts";
import MakePayment from "./pages/MakePayment";
import MaintenanceRequest from "./pages/MaintenanceRequest";
import Notices from "./pages/Notices";
import VacateNotice from "./pages/VacateNotice";
import Profile from "./pages/Profile";
import VacateNotices from "./pages/VacateNotices";
import MaintenanceList from "./components/Maintenance/MaintenanceList";

// 🆕 Receipt preview after payment
import PaymentSuccess from "./pages/PaymentSuccess";

const App = () => (
  <AuthProvider>
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />

      {/* Admin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      {/* Caretaker */}
      <Route
        path="/caretaker"
        element={
          <ProtectedRoute allowedRoles={["caretaker"]}>
            <CaretakersDashboard />
          </ProtectedRoute>
        }
      />

      {/* Tenant */}
      <Route
        path="/tenant"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <TenantsDashboard />
          </ProtectedRoute>
        }
      />

      {/* Tenant feature routes */}
      <Route
        path="/payments"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <Payments />
          </ProtectedRoute>
        }
      />
      <Route
        path="/receipts"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <Receipts />
          </ProtectedRoute>
        }
      />
      <Route
        path="/make-payment"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <MakePayment />
          </ProtectedRoute>
        }
      />
      <Route
        path="/maintenance-request"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <MaintenanceRequest />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notices"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <Notices />
          </ProtectedRoute>
        }
      />
      <Route
        path="/vacate-notice"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <VacateNotice />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <Profile />
          </ProtectedRoute>
        }
      />

      {/* 🆕 Payment success route */}
      <Route
        path="/payment-success"
        element={
          <ProtectedRoute allowedRoles={["tenant"]}>
            <PaymentSuccess />
          </ProtectedRoute>
        }
      />

      {/* Admin/Caretaker: view vacate notices */}
      <Route
        path="/vacate-notices"
        element={
          <ProtectedRoute allowedRoles={["admin", "caretaker"]}>
            <VacateNotices />
          </ProtectedRoute>
        }
      />

      {/* Admin/Caretaker: view maintenance requests */}
      <Route
        path="/maintenance-requests"
        element={
          <ProtectedRoute allowedRoles={["admin", "caretaker"]}>
            <MaintenanceList />
          </ProtectedRoute>
        }
      />

      {/* Admin/Caretaker: register flows & tenant list */}
      <Route
        path="/register-caretaker"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <RegisterCaretaker />
          </ProtectedRoute>
        }
      />
      <Route
        path="/register-tenant"
        element={
          <ProtectedRoute allowedRoles={["admin", "caretaker"]}>
            <RegisterTenant />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tenants"
        element={
          <ProtectedRoute allowedRoles={["admin", "caretaker"]}>
            <TenantList />
          </ProtectedRoute>
        }
      />

      {/* Redirect everything else to login */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  </AuthProvider>
);

export default App;