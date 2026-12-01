import React, { useEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";

export default function Units() {
  const theme = useTheme();
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/units")
      .then(res => res.json())
      .then(data => {
        setUnits(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading units...</div>;

  return (
    <div className="page-container">
      <h1>Units</h1>
      <table>
        <thead>
          <tr>
            <th>Number</th>
            <th>Type</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {units.map(u => (
            <tr key={u.id || u._id}>
              <td>{u.number}</td>
              <td>{u.type}</td>
              <td>{u.status}</td>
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