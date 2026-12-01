import React, { useState, useEffect } from "react";
import axios from "axios";
import { Box, Button, TextField, Typography, MenuItem, Alert, Paper, Grid } from "@mui/material";
import { useAuth } from "../context/AuthContext";

export default function RegisterTenant() {
  const { token, user } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    idNumber: "",
    password: "",
    confirmPassword: "",
    propertyId: "",
    unitId: "",
    unitType: "",
    leasePeriod: "",
    rentAmount: "",
    paymentStatus: "Pending",
  });
  const [properties, setProperties] = useState([]);
  const [units, setUnits] = useState([]);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    axios
      .get("/api/properties", { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setProperties(res.data.properties || []))
      .catch(() => setProperties([]));
  }, [token]);

  useEffect(() => {
    if (user?.role === "caretaker" && properties.length === 1 && !form.propertyId) {
      setForm(f => ({ ...f, propertyId: properties[0]._id }));
    }
  }, [user, properties, form.propertyId]);

  useEffect(() => {
    if (!form.propertyId) return setUnits([]);
    axios
      .get(`/api/properties/${form.propertyId}/units/vacant`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(res => setUnits(res.data.units || []))
      .catch(() => setUnits([]));
  }, [form.propertyId, token]);

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (!form.email) {
      setMessage({ type: "error", text: "Email is required." });
      return;
    }
    if (!form.password) {
      setMessage({ type: "error", text: "Password is required." });
      return;
    }
    if (form.password !== form.confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match." });
      return;
    }

    try {
      // 1) Create the User
      const { data: userData } = await axios.post(
        "/api/users",
        {
          name:       form.name,
          email:      form.email,
          phone:      form.phone,
          idNumber:   form.idNumber,
          password:   form.password,
          role:       "tenant",
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const userId = userData._id;
      if (!userId) throw new Error("User creation failed.");

      // 2) Create the Tenant
      await axios.post(
        "/api/tenants",
        {
          userId,
          name:         form.name,
          email:        form.email,
          phone:        form.phone,
          idNumber:     form.idNumber,
          propertyId:   form.propertyId,
          unitId:       form.unitId,
          unitType:     form.unitType,
          leasePeriod:  form.leasePeriod,
          rentAmount:   parseFloat(form.rentAmount) || 0,
          paymentStatus: form.paymentStatus,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // 3) Allocate the unit
      await axios.put(
        `/api/properties/${form.propertyId}/units/${form.unitId}/allocate`,
        { tenantId: userId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage({ type: "success", text: "Tenant registered successfully." });

      // Reset form (keep propertyId if caretaker has only one)
      setForm({
        name: "",
        email: "",
        phone: "",
        idNumber: "",
        password: "",
        confirmPassword: "",
        propertyId:
          user.role === "caretaker" && properties.length === 1
            ? properties[0]._id
            : "",
        unitId: "",
        unitType: "",
        leasePeriod: "",
        rentAmount: "",
        paymentStatus: "Pending",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.error || err.message || "Registration failed.",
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
          {properties.map(p => (
            <MenuItem key={p._id} value={p._id}>
              {p.name}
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
          <Alert severity={message.type} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="name"
                label="Full Name"
                value={form.name}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="email"
                label="Email"
                value={form.email}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="phone"
                label="Phone"
                value={form.phone}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="idNumber"
                label="ID Number"
                value={form.idNumber}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="password"
                label="Password"
                type="password"
                value={form.password}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="confirmPassword"
                label="Confirm Password"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
                fullWidth
              />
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
                {units.map(u => (
                  <MenuItem key={u._id} value={u._id}>
                    {u.number}
                  </MenuItem>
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
              <TextField
                name="leasePeriod"
                label="Lease Period (months)"
                value={form.leasePeriod}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                name="rentAmount"
                label="Rent Amount (KES)"
                type="number"
                value={form.rentAmount}
                onChange={handleChange}
                required
                fullWidth
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                fullWidth
                sx={{ py: 1.2, fontWeight: 600, mt: 2 }}
              >
                Register Tenant
              </Button>
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
}