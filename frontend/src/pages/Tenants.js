import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "@mui/material/styles";

export default function Tenants() {
  const theme = useTheme();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/tenants")
      .then(res => res.json())
      .then(data => {
        setTenants(data.tenants || []);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading tenants...</div>;

  return (
    <div className="page-container">
      <h1>Tenants</h1>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Unit</th>
            <th>Email</th>
            <th>Profile</th>
          </tr>
        </thead>
        <tbody>
          {tenants.map(t => (
            <tr key={t._id}>
              <td>{t.name}</td>
              <td>{t.unitId?.number}</td>
              <td>{t.email}</td>
              <td>
                <Link to={`/tenant/${t._id}`}>View</Link>
              </td>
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