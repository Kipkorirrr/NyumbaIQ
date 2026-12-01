import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Typography
} from "@mui/material";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import DashboardMetricCard from "../components/DashboardMetricCard";

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [aiHealth, setAiHealth] = useState({ status: "checking" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPlatform = useCallback(async () => {
    setLoading(true);
    setError("");
    const [summaryResult, healthResult] = await Promise.allSettled([
      api.get("/admin/platform/summary"),
      api.get("/ai/health")
    ]);
    const failures = [];
    if (summaryResult.status === "fulfilled") setSummary(summaryResult.value.data);
    else failures.push("platform KPIs");
    if (healthResult.status === "fulfilled") setAiHealth(healthResult.value.data);
    else {
      setAiHealth({ status: "unavailable" });
      failures.push("AI service status");
    }
    if (failures.length) setError(`Could not load ${failures.join(" and ")}.`);
    setLoading(false);
  }, []);

  useEffect(() => { loadPlatform(); }, [loadPlatform]);

  if (loading) return <Box sx={{ minHeight: 420, display: "grid", placeItems: "center" }}><CircularProgress color="success" /></Box>;

  const platform = summary || {};
  const aiAvailable = aiHealth.status === "ok";
  const topCities = (platform.propertiesByCity || []).slice(0, 5);

  return (
    <Box sx={{ width: "100%", maxWidth: 1440, mx: "auto", px: { xs: 0, md: 2 }, py: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar sx={{ bgcolor: "primary.main", color: "primary.contrastText", width: 52, height: 52 }}>N</Avatar>
          <Box>
            <Typography variant="h4" fontWeight={850} letterSpacing="-.04em">Platform control center</Typography>
            <Typography color="text.secondary">Welcome, {user?.name || "Super Admin"} · NyumbaIQ governance</Typography>
          </Box>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} flexWrap="wrap" gap={1.5}>
          <Chip
            icon={<Box sx={{ width: 8, height: 8, display: "inline-block", borderRadius: "50%", bgcolor: aiAvailable ? "success.main" : "error.main" }} />}
            label={`AI service ${aiAvailable ? "online" : "unavailable"}`}
            color={aiAvailable ? "success" : "error"}
            variant="outlined"
          />
          <Button variant="outlined" onClick={() => navigate("/portal/admin/organizations")}>Manage landlords</Button>
          <Button onClick={loadPlatform}>Refresh</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2, mb: 3 }}>
        <DashboardMetricCard icon={<GroupsRoundedIcon />} label="Organizations" value={platform.totalOrganizations || 0} note={`${(platform.organizations || []).filter(organization => organization.isVerified).length} verified landlords`} />
        <DashboardMetricCard icon={<ApartmentRoundedIcon />} label="Properties" value={platform.properties || 0} note={`${(platform.propertiesByCity || []).length} cities represented`} />
        <DashboardMetricCard icon={<VerifiedUserRoundedIcon />} label="Portfolio occupancy" value={`${platform.occupancyRate || 0}%`} note={`${platform.occupiedUnits || 0} occupied of ${platform.units || 0} units`} />
        <DashboardMetricCard icon={<PaymentsRoundedIcon />} label="Rent collected" value={`KES ${Number(platform.collected || 0).toLocaleString()}`} note={`${platform.completedPayments || 0} completed payments`} />
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 2fr) minmax(280px, 1fr)" }, gap: 2.5 }}>
        <Paper sx={{ p: 2.5, border: 1, borderColor: "divider" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
            <Box>
              <Typography variant="h6" fontWeight={820}>Portfolio by city</Typography>
              <Typography variant="body2" color="text.secondary">Leading locations across the platform.</Typography>
            </Box>
            <Button size="small" onClick={() => navigate("/portal/admin/organizations")}>Landlord governance</Button>
          </Stack>
          <Stack spacing={1}>
            {topCities.map(city => (
              <Stack key={city._id} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Typography>{city._id || "Unspecified"}</Typography>
                <Chip size="small" label={`${city.count} properties`} />
              </Stack>
            ))}
            {!topCities.length && <Typography color="text.secondary">No property data available.</Typography>}
            {(platform.propertiesByCity || []).length > topCities.length && (
              <Typography variant="caption" color="text.secondary">Showing the top {topCities.length} of {platform.propertiesByCity.length} cities.</Typography>
            )}
          </Stack>
        </Paper>
        <Paper sx={{ p: 2.5, border: 1, borderColor: "divider" }}>
          <Typography variant="h6" fontWeight={820} sx={{ mb: 1 }}>AI service status</Typography>
          <Typography variant="body2" color="text.secondary">FastAPI platform integration health.</Typography>
          <Box sx={{
            mt: 2,
            p: 1.5,
            bgcolor: aiAvailable ? "#D1FAE5" : "error.light",
            border: "1px solid",
            borderColor: aiAvailable ? "#10B981" : "error.main",
            borderRadius: 2
          }}>
            <Typography fontWeight={750} color={aiAvailable ? "#042F2E" : "text.primary"}>{aiAvailable ? "Online" : "Unavailable"}</Typography>
            <Typography variant="body2" color={aiAvailable ? "#042F2E" : "text.secondary"}>
              {aiAvailable ? "FastAPI bridge responded successfully." : "FastAPI health endpoint did not respond."}
            </Typography>
          </Box>
          <Button size="small" sx={{ mt: 1 }} onClick={loadPlatform}>Check again</Button>
        </Paper>
      </Box>
    </Box>
  );
}
