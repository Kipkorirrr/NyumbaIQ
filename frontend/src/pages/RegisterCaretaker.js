import React, { useState, useEffect } from "react";
import {
  Box, Button, TextField, Typography, MenuItem, Alert, Paper
} from "@mui/material";
import Grid from "@mui/material/Grid"; // MUI v7+ Grid
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const RegisterCaretaker = () => {
  const { token } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    propertyId: "",
  });
  const [properties, setProperties] = useState([]);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    axios.get("/api/properties", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => setProperties(res.data.properties || []))
      .catch(() => setProperties([]));
  }, [token]);

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (form.password !== form.confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match." });
      return;
    }
    try {
      const payload = { ...form };
      delete payload.confirmPassword;
      await axios.post(
        "/api/auth/create-caretaker",
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessage({ type: "success", text: "Caretaker registered successfully." });
      setForm({
        name: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
        propertyId: "",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Registration failed.",
      });
    }
  };

  return (
    <Box sx={{ maxWidth: 600, mx: "auto", mt: 6 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h5" mb={3} fontWeight={600} color="primary">
          Register Caretaker
        </Typography>
        {message.text && (
          <Alert severity={message.type} sx={{ mb: 2 }}>{message.text}</Alert>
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
            <Grid size={{ xs: 12 }}>
              <Button type="submit" variant="contained" color="primary" fullWidth sx={{ py: 1.2, fontWeight: 600, mt: 2 }}>
                Register Caretaker
              </Button>
            </Grid>
          </Grid>
        </form>
      </Paper>
    </Box>
  );
};

export default RegisterCaretaker;