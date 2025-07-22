import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

export default function TenantProfile() {
  const { id } = useParams();
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/tenants/${id}`)
      .then(res => res.json())
      .then(data => {
        setTenant(data);
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div>Loading tenant details...</div>;
  if (!tenant) return <div>Tenant not found.</div>;

  return (
    <div className="page-container">
      <h1>{tenant.name}</h1>
      <p><strong>Email:</strong> {tenant.email}</p>
      <p><strong>Unit:</strong> {tenant.unitId?.number}</p>
      <p><strong>Phone:</strong> {tenant.phone}</p>
      {/* Add more fields as needed */}
      <style>{`.page-container { margin: 2rem; }`}</style>
    </div>
  );
}