import React, { useState, useEffect } from "react";
import {
  Box, Button, TextField, Typography, MenuItem, Alert, Paper, Grid
} from "@mui/material";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const RegisterTenant = () => {
  const { token, user } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    idNumber: "",
    password: "",
    confirmPassword: "",
    unitId: "",
    propertyId: "",
    unitType: "",
    leasePeriod: "",
    rentAmount: "",
    paymentStatus: "Pending"
  });
  const [properties, setProperties] = useState([]);
  const [units, setUnits] = useState([]);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    axios.get("/api/properties", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => setProperties(res.data.properties || []))
      .catch(() => setProperties([]));
  }, [token]);

  useEffect(() => {
    if (user?.role === "caretaker" && properties.length === 1 && !form.propertyId) {
      setForm(f => ({
        ...f,
        propertyId: properties[0]._id || properties[0].id
      }));
    }
  }, [user, properties, form.propertyId]);

  useEffect(() => {
    if (!form.propertyId) return setUnits([]);
    axios.get(`/api/properties/${form.propertyId}/units/vacant`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => setUnits(res.data.units || []))
      .catch(() => setUnits([]));
  }, [form.propertyId, token]);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (form.password !== form.confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match." });
      return;
    }

    try {
      const payload = {
        user: user._id, // ✅ permanent fix: links tenant to user correctly
        name: form.name,
        email: form.email,
        phone: form.phone,
        idNumber: form.idNumber,
        password: form.password,
        unitId: form.unitId,
        propertyId: form.propertyId,
        unitType: form.unitType,
        leasePeriod: form.leasePeriod,
        rentAmount: parseFloat(form.rentAmount) || 0,
        paymentStatus: form.paymentStatus
      };

      await axios.post("/api/auth/create-tenant", payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setMessage({ type: "success", text: "Tenant registered successfully." });
      setForm({
        name: "",
        email: "",
        phone: "",
        idNumber: "",
        password: "",
        confirmPassword: "",
        unitId: "",
        propertyId: user?.role === "caretaker" && properties.length === 1
          ? properties[0]._id || properties[0].id
          : "",
        unitType: "",
        leasePeriod: "",
        rentAmount: "",
        paymentStatus: "Pending"
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Registration failed."
      });
    }
  };

  const renderPropertyField = () => {
    if (user?.role === "admin" || (user?.role === "caretaker" && properties.length > 1)) {
      return (
        <TextField
          select
          name="propertyId"
          label="Property"
          value={form.propertyId}
          onChange={handleChange}
          required
          fullWidth
        >
          {properties.length === 0 &&
            <MenuItem value="">No properties found</MenuItem>
          }
          {properties.map(property => (
            <MenuItem key={property._id || property.id} value={property._id || property.id}>
              {property.name}
            </MenuItem>
          ))}
        </TextField>
      );
    }
    if (user?.role === "caretaker" && properties.length === 1) {
      return (
        <TextField
          name="propertyId"
          label="Property"
          value={properties[0].name}
          InputProps={{ readOnly: true }}
          fullWidth
        />
      );
    }
    return null;
  };

  return (
    <Box sx={{ maxWidth: 700, mx: "auto", mt: 6 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h5" mb={3} fontWeight={600} color="primary">
          Register Tenant
        </Typography>
        {message.text && (
          <Alert severity={message.type} sx={{ mb: 2 }}>{message.text}</Alert>
        )}
        <form onSubmit={handleSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="name" label="Full Name" value={form.name} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="email" label="Email" value={form.email} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="phone" label="Phone" value={form.phone} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="idNumber" label="ID Number" value={form.idNumber} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="password" label="Password" type="password" value={form.password} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="confirmPassword" label="Confirm Password" type="password" value={form.confirmPassword} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              {renderPropertyField()}
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                name="unitId"
                label="Unit"
                value={form.unitId}
                onChange={handleChange}
                required
                fullWidth
                disabled={!form.propertyId}
                helperText="Only vacant units are shown"
              >
                {form.propertyId && units.length === 0 && (
                  <MenuItem value="">No vacant units</MenuItem>
                )}
                {units.map(unit => (
                  <MenuItem key={unit._id} value={unit._id}>{unit.number}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                name="unitType"
                label="Unit Type"
                value={form.unitType}
                onChange={handleChange}
                required
                fullWidth
              >
                <MenuItem value="">Select unit type</MenuItem>
                <MenuItem value="1B">1 Bedroom</MenuItem>
                <MenuItem value="2B">2 Bedroom</MenuItem>
                <MenuItem value="3B">3 Bedroom</MenuItem>
                <MenuItem value="studio">Studio</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="leasePeriod" label="Lease Period (months)" value={form.leasePeriod} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField name="rentAmount" label="Rent Amount (KES)" type="number" value={form.rentAmount} onChange={handleChange} required fullWidth />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Button type="submit" variant="contained" color="primary" fullWidth sx={{ py: 1.2, fontWeight: 600, mt: 2 }}>
                Register Tenant
              </Button>
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
};

export default RegisterTenant;