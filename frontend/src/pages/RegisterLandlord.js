import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  FormControl,
  IconButton,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../api";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";

const cities = ["Nairobi", "Embu", "Kutus", "Kerugoya", "Sagana", "Nanyuki", "Nakuru", "Mombasa", "Kisumu", "Other"];

export default function RegisterLandlord() {
  const [form, setForm] = useState({
    name: "",
    organizationName: "",
    email: "",
    phone: "",
    city: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { mode, toggleMode } = useAppTheme();
  const navigate = useNavigate();

  const handleSubmit = async event => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/register-landlord`, form);
      if (!response.data.token || !response.data.user) {
        throw new Error("Registration completed without a sign-in session. Please sign in.");
      }
      login(response.data.user, response.data.token);
      navigate("/portal/landlord", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not register your portfolio.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", py: { xs: 3, md: 6 }, px: 2, position: "relative", display: "grid", alignItems: "center" }}>
      <IconButton
        onClick={toggleMode}
        aria-label={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
        sx={{ position: "absolute", top: 16, right: 16, zIndex: 1, bgcolor: "background.paper", border: 1, borderColor: "divider" }}
      >
        {mode === "light" ? <Brightness4Icon /> : <Brightness7Icon />}
      </IconButton>
      <Container maxWidth="sm" sx={{ width: "100%" }}>
        <Button component={Link} to="/" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 2, color: "text.secondary" }}>
          Back to NyumbaIQ
        </Button>
        <Paper elevation={0} sx={{ p: { xs: 3, sm: 5 }, border: 1, borderColor: "divider", borderRadius: 3, boxShadow: 2 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 3 }}>
            <Box sx={{ width: 40, height: 40, display: "grid", placeItems: "center", borderRadius: 2, bgcolor: "primary.main", color: "primary.contrastText", fontWeight: 900 }}>N</Box>
            <Typography variant="h6" fontWeight={850}>NyumbaIQ</Typography>
          </Stack>
          <Typography variant="overline" sx={{ color: "primary.dark", fontWeight: 850, letterSpacing: ".13em" }}>LANDLORD ONBOARDING</Typography>
          <Typography variant="h4" fontWeight={850} sx={{ mt: .5, letterSpacing: "-.04em" }}>Bring your portfolio to NyumbaIQ</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3, lineHeight: 1.7 }}>
            Create an owner account to organize rentals, residents, maintenance, and payments in one workspace.
          </Typography>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2.5}>
              <TextField
                label="Full name"
                required
                autoComplete="name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
              />
              <TextField
                label="Organization / portfolio name"
                required
                value={form.organizationName}
                onChange={event => setForm({ ...form, organizationName: event.target.value })}
              />
              <TextField
                label="Email address"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
              />
              <TextField
                label="M-Pesa phone"
                required
                autoComplete="tel"
                placeholder="+254 7XX XXX XXX"
                value={form.phone}
                onChange={event => setForm({ ...form, phone: event.target.value })}
              />
              <FormControl required fullWidth>
                <InputLabel id="primary-city-label">Primary city</InputLabel>
                <Select
                  labelId="primary-city-label"
                  label="Primary city"
                  value={form.city}
                  onChange={event => setForm({ ...form, city: event.target.value })}
                >
                  {cities.map(city => <MenuItem key={city} value={city}>{city}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField
                label="Password"
                type="password"
                required
                inputProps={{ minLength: 8 }}
                autoComplete="new-password"
                helperText="Use at least 8 characters."
                value={form.password}
                onChange={event => setForm({ ...form, password: event.target.value })}
              />
              <Button type="submit" variant="contained" size="large" disabled={submitting} sx={{ py: 1.3 }}>
                {submitting ? "Creating your portfolio..." : "Create landlord account"}
              </Button>
            </Stack>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 3, textAlign: "center" }}>
            Already have an account? <MuiLink component={Link} to="/login" sx={{ color: "primary.dark", fontWeight: 750 }}>Sign in</MuiLink>
          </Typography>
        </Paper>
      </Container>
    </Box>
  );
}
