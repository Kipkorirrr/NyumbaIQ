import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api.js"; // Path correct for src/components/Payments/
import { useAuth } from "../../context/AuthContext";

export default function PaymentList({ isTenant }) {
  const [payments, setPayments] = useState([]);
  const { user } = useAuth();

  useEffect(() => {
    // Use /payments for both tenant and admin/caretaker; backend handles filtering by role
    api.get("/payments")
      .then(res => setPayments(res.data))
      .catch(() => setPayments([]));
  }, []);

  return (
    <div className="container">
      <h2>Payments</h2>
      {user && user.role === "tenant" && (
        <Link to="/payments/new"><button>Pay Rent</button></Link>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>Amount</th>
            <th>Date</th>
            <th>Month</th>
            <th>Status</th>
            <th>Unit</th>
            <th>Property</th>
            {user && (user.role === "admin" || user.role === "caretaker") && <th>Tenant</th>}
            {(user && (user.role === "admin" || user.role === "caretaker")) && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {payments.map(p => (
            <tr key={p._id}>
              <td>{p.amount}</td>
              <td>{p.date ? new Date(p.date).toLocaleDateString() : ""}</td>
              <td>{p.month}</td>
              <td>{p.status}</td>
              <td>{p.unit && p.unit.number ? p.unit.number : "-"}</td>
              <td>{p.property && p.property.name ? p.property.name : "-"}</td>
              {user && (user.role === "admin" || user.role === "caretaker") && (
                <td>
                  {p.tenant && p.tenant.name ? p.tenant.name : "-"}
                </td>
              )}
              {(user && (user.role === "admin" || user.role === "caretaker")) && (
                <td>
                  <Link to={`/payments/${p._id}/edit`}>Edit</Link>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}