import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

export default function TenantForm() {
  const [form, setForm] = useState({ name: "", email: "", unitCode: "" });
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const { id } = useParams();

  useEffect(() => {
    if (id) {
      api.get(`/tenants/${id}`).then(res => setForm(res.data));
    }
  }, [id]);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      if (id) {
        await api.put(`/tenants/${id}`, form);
        setMessage("Updated!");
      } else {
        await api.post("/tenants", form);
        setMessage("Created!");
      }
      setTimeout(() => navigate("/tenants"), 800);
    } catch (err) {
      setMessage("Error occurred.");
    }
  };

  return (
    <div className="container">
      <h2>{id ? "Edit" : "Add"} Tenant</h2>
      <form onSubmit={handleSubmit}>
        <input name="name" placeholder="Tenant Name" value={form.name} onChange={handleChange} required />
        <input name="email" placeholder="Email" value={form.email} onChange={handleChange} required />
        <input name="unitCode" placeholder="Unit Code" value={form.unitCode} onChange={handleChange} required />
        <button type="submit">{id ? "Update" : "Create"}</button>
        {message && <div>{message}</div>}
      </form>
    </div>
  );
}