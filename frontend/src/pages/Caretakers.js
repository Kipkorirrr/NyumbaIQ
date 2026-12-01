import React, { useEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";

export default function Caretakers() {
  const theme = useTheme();
  const [caretakers, setCaretakers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/caretakers")
      .then(res => res.json())
      .then(data => {
        setCaretakers(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading caretakers...</div>;

  return (
    <div className="page-container">
      <h1>Caretakers</h1>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Contact</th>
          </tr>
        </thead>
        <tbody>
          {caretakers.map(c => (
            <tr key={c.id || c._id}>
              <td>{c.name}</td>
              <td>{c.contact}</td>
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