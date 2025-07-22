import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";

export default function UnitForm() {
  const [form, setForm] = useState({ code: "", type: "", rent: "", occupied: false });
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const { id } = useParams();

  useEffect(() => {
    if (id) {
      api.get(`/units/${id}`).then(res => setForm(res.data));
    }
  }, [id]);

  const handleChange = e => {
    const { name, value, type: t, checked } = e.target;
    setForm({ ...form, [name]: t === "checkbox" ? checked : value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      if (id) {
        await api.put(`/units/${id}`, form);
        setMessage("Updated!");
      } else {
        await api.post("/units", form);
        setMessage("Created!");
      }
      setTimeout(() => navigate("/units"), 800);
    } catch (err) {
      setMessage("Error occurred.");
    }
  };

  return (
    <div className="container">
      <h2>{id ? "Edit" : "Add"} Unit</h2>
      <form onSubmit={handleSubmit}>
        <input name="code" placeholder="Unit Code" value={form.code} onChange={handleChange} required />
        <select name="type" value={form.type} onChange={handleChange} required>
          <option value="">Type</option>
          <option value="Studio">Studio</option>
          <option value="1BR">1 Bedroom</option>
          <option value="2BR">2 Bedroom</option>
          <option value="3BR">3 Bedroom</option>
        </select>
        <input name="rent" placeholder="Monthly Rent" value={form.rent} onChange={handleChange} required type="number" />
        <label>
          <input type="checkbox" name="occupied" checked={form.occupied} onChange={handleChange} /> Occupied
        </label>
        <button type="submit">{id ? "Update" : "Create"}</button>
        {message && <div>{message}</div>}
      </form>
    </div>
  );
}