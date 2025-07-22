import React from "react";
import { useAuth } from "../contexts/AuthContext";
import { Navigate } from "react-router-dom";

export default function RoleGate({ allowed, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (!allowed.includes(user.role)) return <div>Access Denied</div>;
  return children;
}