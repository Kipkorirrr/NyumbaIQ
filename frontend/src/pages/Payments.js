import React, { useEffect, useState } from "react";

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/payments")
      .then(res => res.json())
      .then(data => {
        setPayments(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading payments...</div>;

  return (
    <div className="page-container">
      <h1>Payments</h1>
      <table>
        <thead>
          <tr>
            <th>Tenant</th>
            <th>Amount</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {payments.map(p => (
            <tr key={p.id || p._id}>
              <td>{p.tenantName || "N/A"}</td>
              <td>{p.amount}</td>
              <td>{p.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <style>{`
        .page-container { margin: 2rem; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ddd; padding: 0.5rem; }
        th { background: #f0f2f5; }
      `}</style>
    </div>
  );
}