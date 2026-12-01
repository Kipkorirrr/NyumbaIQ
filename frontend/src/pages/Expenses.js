import React, { useEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";

export default function Expenses() {
  const theme = useTheme();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/expenses")
      .then(res => res.json())
      .then(data => {
        setExpenses(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading expenses...</div>;

  return (
    <div className="page-container">
      <h1>Expenses</h1>
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Amount</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map(e => (
            <tr key={e.id || e._id}>
              <td>{e.description}</td>
              <td>{e.amount}</td>
              <td>{e.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <style>{`
        .page-container { margin: 2rem; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid ${theme.palette.divider}; padding: 0.5rem; }
        th { background: ${theme.palette.action.hover}; color: ${theme.palette.text.primary}; }
      `}</style>
    </div>
  );
}