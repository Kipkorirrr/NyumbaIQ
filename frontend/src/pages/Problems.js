import React, { useEffect, useState } from "react";

export default function Problems() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/problems")
      .then(res => res.json())
      .then(data => {
        setProblems(data);
        setLoading(false);
      });
  }, []);

  if (loading) return <div>Loading maintenance requests...</div>;

  return (
    <div className="page-container">
      <h1>Maintenance Requests</h1>
      <ul>
        {problems.map(p => (
          <li key={p.id || p._id}>
            <strong>{p.title}:</strong> {p.description}
          </li>
        ))}
      </ul>
      <style>{`.page-container { margin: 2rem; }`}</style>
    </div>
  );
}