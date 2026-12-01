import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import BuildIcon from "@mui/icons-material/Build";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import { useNavigate } from "react-router-dom";
import api from "../api";
import DashboardMetricCard from "../components/DashboardMetricCard";
import { sumCompletedRentPayments } from "../utils/dashboardMetrics";

const isPaid = status => ["completed", "paid"].includes(String(status || "").toLowerCase());

export default function CaretakersDashboard() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [stats, setStats] = useState({});
  const [payments, setPayments] = useState([]);
  const [properties, setProperties] = useState([]);
  const [maintenanceCount, setMaintenanceCount] = useState(0);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      api.get(`/caretaker/stats?month=${month}`),
      api.get(`/caretaker/payments?month=${month}`),
      api.get("/caretaker/properties"),
      api.get("/caretaker/maintenance-requests")
    ]);

    const failures = [];
    if (results[0].status === "fulfilled") setStats(results[0].value.data || {});
    else failures.push("dashboard metrics");
    if (results[1].status === "fulfilled") setPayments(Array.isArray(results[1].value.data) ? results[1].value.data : []);
    else failures.push("payments");
    if (results[2].status === "fulfilled") setProperties(Array.isArray(results[2].value.data) ? results[2].value.data : []);
    else failures.push("assigned properties");
    if (results[3].status === "fulfilled") {
      const data = results[3].value.data;
      setMaintenanceCount(Array.isArray(data) ? data.length : 0);
      setMaintenanceRequests(Array.isArray(data) ? data : []);
    } else failures.push("maintenance requests");
    if (failures.length) setError(`Could not load ${failures.join(", ")}.`);
    setLoading(false);
  }, [month]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const actions = [
    { title: "Register Tenant", description: "Create a tenant account and assign a vacant unit.", label: "Register tenant", path: "/register-tenant", icon: <GroupsRoundedIcon /> },
    { title: "Record Expense", description: "Add a property expense for review.", label: "Record expense", path: "/portal/caretaker/expenses", icon: <ReceiptLongRoundedIcon /> },
    { title: "Send Notice", description: "Notify tenants about an assigned property.", label: "Send notice", path: "/portal/caretaker/notices", icon: <ReceiptLongRoundedIcon /> },
    { title: "Log Maintenance", description: `${maintenanceCount} open request${maintenanceCount === 1 ? "" : "s"}.`, label: "Log maintenance", path: "/portal/caretaker/maintenance", icon: <BuildIcon /> }
  ];

  if (loading) {
    return <Box sx={{ minHeight: 420, display: "grid", placeItems: "center" }}><CircularProgress color="success" /></Box>;
  }

  const income = sumCompletedRentPayments(payments);

  return (
    <Box sx={{ width: "100%", maxWidth: 1440, mx: "auto", py: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="overline" color="primary.main" fontWeight={800} letterSpacing=".12em">CARETAKER PORTAL</Typography>
          <Typography variant="h4" fontWeight={850} letterSpacing="-.04em">Property operations</Typography>
          <Typography color="text.secondary">
            {properties.length ? `Managing ${properties.length} assigned propert${properties.length === 1 ? "y" : "ies"}` : "No properties are assigned yet."}
          </Typography>
        </Box>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField
            select
            label="Month filter"
            value={month === "ALL" ? "ALL" : "SPECIFIC"}
            onChange={event => setMonth(event.target.value === "ALL" ? "ALL" : new Date().toISOString().slice(0, 7))}
            sx={{ width: { xs: "100%", sm: 180 } }}
          >
            <MenuItem value="SPECIFIC">Choose a month</MenuItem>
            <MenuItem value="ALL">All Months</MenuItem>
          </TextField>
          {month !== "ALL" && (
            <TextField
              label="Billing month"
              type="month"
              value={month}
              onChange={event => setMonth(event.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ width: { xs: "100%", sm: 220 } }}
            />
          )}
          <Button variant="contained" onClick={() => navigate("/register-tenant")}>Register tenant</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      {properties.length > 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Assigned properties: {properties.map(property => property.name).join(", ")}
        </Alert>
      )}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2, mb: 3 }}>
        <DashboardMetricCard icon={<ApartmentRoundedIcon />} label="Assigned Properties" value={stats.totalProperties ?? properties.length} />
        <DashboardMetricCard icon={<GroupsRoundedIcon />} label="Active Tenants" value={stats.totalTenants ?? "—"} />
        <DashboardMetricCard icon={<PaymentsRoundedIcon />} label={month === "ALL" ? "Collected" : "Collected This Month"} value={`KES ${income.toLocaleString()}`} note={month === "ALL" ? "All Months" : month} />
        <DashboardMetricCard icon={<BuildIcon />} label="Open Tickets" value={maintenanceCount} />
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" }, gap: 2.5 }}>
        <Paper sx={{ p: 2.5, border: 1, borderColor: "divider" }}>
          <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>Quick actions</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
            {actions.map(action => (
              <Card key={action.path} variant="outlined" sx={{ display: "flex", flexDirection: "column" }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {action.icon}
                    <Typography fontWeight={750}>{action.title}</Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{action.description}</Typography>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button fullWidth variant="contained" onClick={() => navigate(action.path)}>{action.label}</Button>
                </CardActions>
              </Card>
            ))}
          </Box>
        </Paper>

        <Paper sx={{ p: 2.5, border: 1, borderColor: "divider" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
            <Box>
              <Typography variant="h6" fontWeight={800}>Recent payments</Typography>
              <Typography variant="body2" color="text.secondary">Assigned properties · {month}</Typography>
            </Box>
            <Button onClick={() => navigate("/portal/caretaker/payments")}>View all</Button>
          </Stack>
          <Stack spacing={1}>
            {payments.slice(0, 5).map(payment => (
              <Stack key={payment._id} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700} noWrap>{payment.tenant?.name || "Tenant"} · {payment.property?.name || "Property"}</Typography>
                  <Typography variant="caption" color="text.secondary">Unit {payment.unit?.number || "—"}</Typography>
                </Box>
                <Stack alignItems="flex-end" spacing={.5} flexShrink={0}>
                  <Typography fontWeight={750}>KES {Number(payment.totalAmount || payment.amount || 0).toLocaleString()}</Typography>
                  <Chip size="small" label={isPaid(payment.status) ? "Paid" : payment.status || "Pending"} color={isPaid(payment.status) ? "success" : "warning"} />
                </Stack>
              </Stack>
            ))}
            {!payments.length && <Typography color="text.secondary">No payments for this billing month.</Typography>}
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2" fontWeight={800}>Recent tickets</Typography>
            {maintenanceRequests.slice(0, 5).map(request => (
              <Stack key={request._id} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700} noWrap>{request.property?.name || "Property"} · Unit {request.unit?.number || "—"}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>{request.description}</Typography>
                </Box>
                <Chip size="small" label={request.status || "pending"} color={request.status === "completed" ? "success" : "warning"} />
              </Stack>
            ))}
            {!maintenanceRequests.length && <Typography color="text.secondary">No open maintenance tickets.</Typography>}
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
