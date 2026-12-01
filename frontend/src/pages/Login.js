import React, { useEffect, useState } from "react";
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Link as MuiLink,
  Paper,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../api";
import NyumbaIQLogo from "../components/NyumbaIQLogo";
import { getPortalPath, hasActiveSession } from "../utils/portal";
import { useAppTheme } from "../context/ThemeContext";

const demoPassword = "12345678";
const demoAccounts = [
  { label: "Landlord", email: "landlord@nyumbaiq.com" },
  { label: "Caretaker", email: "caretaker@nyumbaiq.com" },
  { label: "Tenant", email: "tenant@nyumbaiq.com" }
];

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { login, user, token } = useAuth();
  const { mode, toggleMode } = useAppTheme();
  const navigate = useNavigate();

  useEffect(() => {
    if (hasActiveSession(token)) {
      const portal = getPortalPath(user?.role);
      if (portal) navigate(portal, { replace: true });
    }
  }, [navigate, token, user]);

  const handleSubmit = async event => {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login`, form);
      const nextPortal = getPortalPath(response.data.user?.role);
      if (!nextPortal) {
        setMessage("This account does not have a supported portal role.");
        return;
      }
      login(response.data.user, response.data.token);
      navigate(nextPortal, { replace: true });
    } catch (error) {
      setMessage(error.response?.data?.message || "Sign in failed. Check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", display: "grid", placeItems: "center", p: 2, position: "relative" }}>
      <IconButton
        onClick={toggleMode}
        aria-label={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
        sx={{ position: "absolute", top: 16, right: 16, zIndex: 1, bgcolor: "background.paper", border: 1, borderColor: "divider" }}
      >
        {mode === "light" ? <Brightness4Icon /> : <Brightness7Icon />}
      </IconButton>
      <Paper elevation={0} sx={{ width: "100%", maxWidth: 1050, overflow: "hidden", borderRadius: 3, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, border: 1, borderColor: "divider", boxShadow: 2 }}>
        <Box sx={{
          p: { xs: 3, sm: 5 },
          bgcolor: mode === "light" ? "text.primary" : "background.paper",
          color: mode === "light" ? "background.paper" : "text.primary",
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          minHeight: 540
        }}>
          <Box component={Link} to="/" sx={{ color: "inherit", textDecoration: "none", display: "inline-flex" }}>
            <NyumbaIQLogo size={38} wordmarkColor="inherit" />
          </Box>
          <Box>
            <Typography variant="h3" fontWeight={850} sx={{ lineHeight: 1.1, letterSpacing: "-.05em" }}>Your property, in better hands.</Typography>
            <Typography sx={{ mt: 2, color: "inherit", opacity: 0.76, lineHeight: 1.8 }}>
              One secure place for property teams and residents to manage the details that matter.
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: "inherit", opacity: 0.58 }}>Built for better property living in Kenya.</Typography>
        </Box>
        <Box sx={{ p: { xs: 3, sm: 5 }, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Box component={Link} to="/" sx={{ display: { md: "none" }, mb: 4, color: "text.primary", textDecoration: "none", alignSelf: "flex-start" }}>
            <NyumbaIQLogo size={38} />
          </Box>
          <Typography variant="overline" sx={{ color: "primary.dark", fontWeight: 850, letterSpacing: ".13em" }}>PORTAL ACCESS</Typography>
          <Typography variant="h4" fontWeight={850} sx={{ mt: .5, letterSpacing: "-.04em" }}>Welcome back</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>Sign in to your NyumbaIQ workspace.</Typography>
          {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2.5}>
              <TextField
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                required
                fullWidth
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
                InputProps={{ startAdornment: <InputAdornment position="start"><EmailOutlinedIcon /></InputAdornment> }}
              />
              <TextField
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                fullWidth
                value={form.password}
                onChange={event => setForm({ ...form, password: event.target.value })}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(current => !current)} edge="end" aria-label={showPassword ? "Hide password" : "Show password"}>
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                }}
              />
              <Button type="submit" variant="contained" size="large" disabled={submitting} sx={{ mt: 1, py: 1.3 }}>
                {submitting ? "Signing in..." : "Go to Portal"}
              </Button>
            </Stack>
          </Box>
          {process.env.NODE_ENV !== "production" && (
            <Accordion
              disableGutters
              elevation={0}
              sx={{
                mt: 2.5,
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
                bgcolor: "background.default",
                "&:before": { display: "none" }
              }}
            >
              <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} aria-controls="qa-credentials-content" id="qa-credentials-header">
                <Typography variant="body2" fontWeight={700}>Demo Test Accounts</Typography>
              </AccordionSummary>
              <AccordionDetails id="qa-credentials-content" sx={{ pt: 0 }}>
                <Alert severity="info" sx={{ mb: 1.5 }}>
                  Demo accounts use the shared password shown below.
                </Alert>
                <Stack spacing={1}>
                  {demoAccounts.map(account => (
                    <Stack key={account.email} direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={650}>{account.label}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{account.email}</Typography>
                      </Box>
                      <Button
                        size="small"
                        onClick={() => {
                          setForm({ email: account.email, password: demoPassword });
                          setMessage("");
                        }}
                      >
                        Use
                      </Button>
                    </Stack>
                  ))}
                  <Typography variant="caption" color="text.secondary">
                    Shared password: {demoPassword}
                  </Typography>
                </Stack>
              </AccordionDetails>
            </Accordion>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 3, textAlign: "center" }}>
            Own property?{" "}
            <MuiLink component={Link} to="/register-landlord" underline="hover" sx={{ color: "primary.dark", fontWeight: 750 }}>
              Register your portfolio on NyumbaIQ
            </MuiLink>
          </Typography>
          <Typography component={Link} to="/" sx={{ mt: 2, textAlign: "center", color: "text.secondary", textDecoration: "none", fontSize: 14 }}>
            ← Back to home
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
