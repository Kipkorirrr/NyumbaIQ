import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate("/login"); };

  return (
    <nav>
      {user && (user.role === "admin" || user.role === "caretaker") && (
        // Admin and Caretaker see Dashboard
        <NavLink to="/">Dashboard</NavLink>
      )}

      {user && user.role === "landlord" && (
        <>
          <NavLink to="/">Dashboard</NavLink>
          <NavLink to="/units">Units</NavLink>
          <NavLink to="/tenants">Tenants</NavLink>
          {/* Only landlord sees this Payments, not admin/caretaker */}
          <NavLink to="/payments">Payments</NavLink>
          <NavLink to="/notices">Notices</NavLink>
          <NavLink to="/send-notice">Send Notice</NavLink>
        </>
      )}

      {user && user.role === "admin" && (
        <>
          {/* Admin can see notices and send notices */}
          <NavLink to="/notices">Notices</NavLink>
          <NavLink to="/send-notice">Send Notice</NavLink>
          {/* Admin can see payments */}
          <NavLink to="/payments">Tenant Payments</NavLink>
        </>
      )}

      {user && user.role === "caretaker" && (
        <>
          <NavLink to="/maintenance">Maintenance</NavLink>
          <NavLink to="/notices">Notices</NavLink>
          <NavLink to="/send-notice">Send Notice</NavLink>
          {/* Caretaker can also see tenant payments */}
          <NavLink to="/payments">Tenant Payments</NavLink>
        </>
      )}

      {user && user.role === "tenant" && (
        <>
          <NavLink to="/payments">Pay Rent</NavLink>
          <NavLink to="/receipts">Receipts</NavLink>
          <NavLink to="/notices">Notices</NavLink>
          <NavLink to="/maintenance">Report Issue</NavLink>
        </>
      )}

      {user ? (
        <button onClick={handleLogout} style={{ marginLeft: "auto" }}>Logout</button>
      ) : (
        <>
          <NavLink to="/login">Login</NavLink>
          <NavLink to="/register">Register</NavLink>
        </>
      )}
    </nav>
  );
}