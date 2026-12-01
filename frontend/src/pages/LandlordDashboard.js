import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography
} from "@mui/material";
import AddHomeWorkRoundedIcon from "@mui/icons-material/AddHomeWorkRounded";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import DashboardMetricCard from "../components/DashboardMetricCard";
import ReceiptModal from "../components/ReceiptModal";

const unitTypes = ["Bedsitter", "Studio", "1-Bedroom", "2-Bedroom", "3-Bedroom", "Commercial"];
const defaultLocation = { latitude: "-0.5667", longitude: "37.2833" };
const amenityOptions = ["Secure parking", "24/7 security", "Water storage", "Backup generator", "Lift", "Garden", "Gym", "CCTV"];
const currentMonth = () => new Date().toISOString().slice(0, 7);
const emptyProperty = {
  name: "", city: "", neighborhood: "", description: "",
  ...defaultLocation,
  unitMix: [{ unitType: "1-Bedroom", count: "1", monthlyRent: "" }],
  whatsappNumber: "", amenities: [], photos: []
};
const emptyCaretaker = { name: "", email: "", phone: "", password: "", propertyIds: [] };
const emptyTenant = { name: "", email: "", phone: "", idNumber: "", password: "", propertyId: "", unitId: "", rentAmount: "", leasePeriod: "12" };
const emptyPaymentConfig = {
  channel: "MPESA_PAYBILL",
  accountNumber: "",
  accountName: "",
  kraPin: "",
  caretakerCanApprovePayments: false
};
const pinIcon = L.divIcon({
  className: "",
  html: '<span style="display:block;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#1976d2;box-shadow:0 1px 5px #333"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9]
});

function MapLocationPicker({ position, onChange }) {
  const map = useMap();
  const latitude = position[0];
  const longitude = position[1];
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat.toFixed(6), longitude: event.latlng.lng.toFixed(6) });
    }
  });
  useEffect(() => { map.setView([latitude, longitude]); }, [map, latitude, longitude]);
  return <Marker position={[latitude, longitude]} icon={pinIcon} />;
}

function attachmentUrl(path) {
  if (!path || !path.startsWith("/uploads")) return path;
  const apiBase = process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_URL || window.location.origin;
  return `${apiBase.replace(/\/api\/?$/, "").replace(/\/$/, "")}${path}`;
}

function SectionTitle({ title, description, action }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mb: 2 }}>
      <Box>
        <Typography variant="h6" fontWeight={820}>{title}</Typography>
        {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

export default function LandlordDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [month] = useState(currentMonth());
  const [properties, setProperties] = useState([]);
  const [units, setUnits] = useState([]);
  const [summary, setSummary] = useState(null);
  const [leads, setLeads] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [notices, setNotices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [payments, setPayments] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState(emptyPaymentConfig);
  const [paymentOrganizationName, setPaymentOrganizationName] = useState("");
  const [paymentSettingsOpen, setPaymentSettingsOpen] = useState(false);
  const [paymentSettingsSaving, setPaymentSettingsSaving] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewingPayment, setReviewingPayment] = useState("");
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState("");
  const [formError, setFormError] = useState("");
  const [propertyOpen, setPropertyOpen] = useState(false);
  const [caretakerOpen, setCaretakerOpen] = useState(false);
  const [tenantOpen, setTenantOpen] = useState(false);
  const [propertyForm, setPropertyForm] = useState(emptyProperty);
  const [caretakerForm, setCaretakerForm] = useState(emptyCaretaker);
  const [tenantForm, setTenantForm] = useState(emptyTenant);
  const [vacantUnits, setVacantUnits] = useState([]);
  const [vacantLoading, setVacantLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedbackSaving, setFeedbackSaving] = useState("");
  const [dismissedInsights, setDismissedInsights] = useState(() => new Set());
  const [maintenancePreview, setMaintenancePreview] = useState("");

  const loadWorkspace = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setLoadError("");
    const requests = await Promise.allSettled([
      api.get("/properties"),
      api.get(`/admin/executive-summary?month=${month}`),
      api.get("/leads"),
      api.get("/maintenance"),
      api.get("/expenses"),
      api.get(`/admin/tenants/payments?month=${month}`),
      api.get("/units"),
      api.get("/notices"),
      api.get("/payments?month=ALL&status=PENDING_APPROVAL"),
      api.get("/payments/config")
    ]);

    const failed = [];
    if (requests[0].status === "fulfilled") setProperties(requests[0].value.data.properties || []);
    else failed.push("properties");
    if (requests[1].status === "fulfilled") setSummary(requests[1].value.data);
    else failed.push("financial and AI summary");
    if (requests[2].status === "fulfilled") setLeads(requests[2].value.data.leads || []);
    else failed.push("viewing inquiries");
    if (requests[3].status === "fulfilled") setMaintenance(requests[3].value.data.requests || []);
    else failed.push("maintenance requests");
    if (requests[4].status === "fulfilled") setExpenses(Array.isArray(requests[4].value.data) ? requests[4].value.data : []);
    else failed.push("expenses");
    if (requests[5].status === "fulfilled") setPayments(requests[5].value.data.tenants || []);
    else failed.push("payments");
    if (requests[6].status === "fulfilled") setUnits(requests[6].value.data || []);
    else failed.push("units");
    if (requests[7].status === "fulfilled") setNotices(Array.isArray(requests[7].value.data) ? requests[7].value.data : []);
    else failed.push("notices");
    if (requests[8].status === "fulfilled") setPendingApprovals(Array.isArray(requests[8].value.data) ? requests[8].value.data : []);
    else failed.push("payment approvals");
    if (requests[9].status === "fulfilled") {
      setPaymentConfig(requests[9].value.data.paymentConfig || emptyPaymentConfig);
      setPaymentOrganizationName(requests[9].value.data.organizationName || "");
    } else failed.push("payment settings");
    if (failed.length) setLoadError(`Some workspace data could not be loaded: ${failed.join(", ")}.`);
    setLoading(false);
    setRefreshing(false);
  }, [month]);

  useEffect(() => { loadWorkspace(); }, [loadWorkspace]);

  useEffect(() => {
    if (!tenantOpen || !tenantForm.propertyId) {
      setVacantUnits([]);
      return;
    }
    let active = true;
    setVacantLoading(true);
    api.get(`/properties/${tenantForm.propertyId}/units/vacant`)
      .then(response => { if (active) setVacantUnits(response.data.units || []); })
      .catch(error => {
        if (active) {
          setVacantUnits([]);
          setFormError(error.response?.data?.error || "Could not load vacant units for that property.");
        }
      })
      .finally(() => { if (active) setVacantLoading(false); });
    return () => { active = false; };
  }, [tenantOpen, tenantForm.propertyId]);

  const metrics = summary?.kpis || {};
  const grossCollected = Number(metrics.collectedRent || 0);
  const mriEstimate = grossCollected * 0.075;
  const monthlyExpenseCount = expenses.filter(expense => {
    const date = new Date(expense.date || expense.createdAt);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 7) === month;
  }).length;
  const vacantCount = useMemo(() => units.filter(unit =>
    !unit.isOccupied && unit.status === "VACANT"
  ).length, [units]);
  const riskScores = summary?.tenantRiskScores || [];
  const flaggedExpenses = summary?.flaggedExpenses || [];
  const maintenanceInsights = summary?.maintenanceInsights || maintenance;
  const visibleRiskScores = riskScores.filter(score => !dismissedInsights.has(`TENANT_RISK-${score.tenantId}`));
  const visibleFlaggedExpenses = flaggedExpenses.filter(expense => !dismissedInsights.has(`EXPENSE_ANOMALY-${expense._id}`));
  const visibleMaintenanceInsights = maintenanceInsights.filter(request => !dismissedInsights.has(`MAINTENANCE_TRIAGE-${request._id}`));
  const mapPosition = useMemo(() => [
    Number(propertyForm.latitude) || Number(defaultLocation.latitude),
    Number(propertyForm.longitude) || Number(defaultLocation.longitude)
  ], [propertyForm.latitude, propertyForm.longitude]);

  const notifySuccess = message => {
    setSuccess(message);
    window.setTimeout(() => setSuccess(""), 5000);
  };

  const updateUnitMix = (index, key, value) => {
    setPropertyForm(current => ({
      ...current,
      unitMix: current.unitMix.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      )
    }));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setFormError("Location access is not available in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => setPropertyForm(current => ({
        ...current,
        latitude: position.coords.latitude.toFixed(6),
        longitude: position.coords.longitude.toFixed(6)
      })),
      () => setFormError("Could not access your location. Choose a point on the map instead.")
    );
  };

  const submitProperty = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const data = new FormData();
    data.append("name", propertyForm.name);
    data.append("city", propertyForm.city);
    data.append("address", propertyForm.neighborhood);
    data.append("description", propertyForm.description);
    data.append("latitude", propertyForm.latitude);
    data.append("longitude", propertyForm.longitude);
    data.append("whatsappNumber", propertyForm.whatsappNumber);
    data.append("amenities", JSON.stringify(propertyForm.amenities));
    data.append("unitMix", JSON.stringify(propertyForm.unitMix.map(item => ({
      ...item,
      count: Number(item.count),
      monthlyRent: Number(item.monthlyRent)
    }))));
    data.append("publicListing", "true");
    data.append("isPublicListed", "true");
    if (propertyForm.photos[0]) data.append("coverImage", propertyForm.photos[0]);
    propertyForm.photos.slice(1).forEach(file => data.append("gallery", file));
    try {
      await api.post("/properties", data);
      setPropertyOpen(false);
      setPropertyForm(emptyProperty);
      notifySuccess("Property and vacant units registered. The listing is ready for public discovery.");
      await loadWorkspace(true);
    } catch (error) {
      setFormError(error.response?.data?.error || "Could not register the property.");
    } finally {
      setSaving(false);
    }
  };

  const submitCaretaker = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await api.post("/auth/create-caretaker", caretakerForm);
      setCaretakerOpen(false);
      setCaretakerForm(emptyCaretaker);
      notifySuccess("Caretaker account created and assigned to the selected properties.");
      await loadWorkspace(true);
    } catch (error) {
      setFormError(error.response?.data?.message || "Could not create caretaker account.");
    } finally {
      setSaving(false);
    }
  };

  const submitTenant = async event => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const unit = vacantUnits.find(candidate => String(candidate._id) === String(tenantForm.unitId));
    if (!unit) {
      setFormError("Select a currently vacant unit.");
      setSaving(false);
      return;
    }
    try {
      await api.post("/auth/create-tenant", {
        ...tenantForm,
        unitType: unit.unitType || (unit.bedrooms === 0 ? "Bedsitter" : `${unit.bedrooms}-Bed`),
        rentAmount: Number(tenantForm.rentAmount || unit.monthlyRent || unit.rentAmount || 0),
        paymentStatus: "Pending"
      });
      setTenantOpen(false);
      setTenantForm(emptyTenant);
      setVacantUnits([]);
      notifySuccess("Tenant onboarded and unit marked occupied.");
      await loadWorkspace(true);
    } catch (error) {
      setFormError(error.response?.data?.error || error.response?.data?.message || "Could not onboard tenant.");
    } finally {
      setSaving(false);
    }
  };

  const updateLeadStatus = async (lead, status) => {
    try {
      await api.patch(`/leads/${lead._id}/status`, { status });
      setLeads(current => current.map(item => item._id === lead._id ? { ...item, status } : item));
    } catch (error) {
      setLoadError(error.response?.data?.error || "Could not update inquiry status.");
    }
  };

  const sendFeedback = async (targetType, insight, label) => {
    const targetId = targetType === "TENANT_RISK" ? insight.tenantId : insight._id;
    const key = `${targetType}-${targetId}-${label}`;
    const prediction = targetType === "TENANT_RISK"
      ? Number(insight.probability)
      : targetType === "EXPENSE_ANOMALY"
        ? Math.min(1, Math.max(0, Number(insight.aiAudit?.riskScore || 0)))
        : Math.min(1, Math.max(0, Number(insight.aiSeverityScore || 0) / 10));
    setFeedbackSaving(key);
    try {
      await api.post("/ai/feedback", {
        targetType,
        ...(targetType === "TENANT_RISK" ? { tenantId: insight.tenantId } : {}),
        ...(targetType === "EXPENSE_ANOMALY" ? { expenseId: insight._id } : {}),
        ...(targetType === "MAINTENANCE_TRIAGE" ? { maintenanceId: insight._id } : {}),
        label,
        prediction,
        reason: targetType === "TENANT_RISK"
          ? insight.explanations?.join("; ") || null
          : targetType === "EXPENSE_ANOMALY"
            ? insight.aiAudit?.reasons?.join("; ") || insight.description || null
            : insight.description || insight.aiCategory || null,
        modelName: targetType === "TENANT_RISK" ? "delinquency" : targetType.toLowerCase()
      });
      if (label === "DISMISS") {
        setDismissedInsights(current => new Set([...current, `${targetType}-${targetId}`]));
        if (targetType === "EXPENSE_ANOMALY") {
          setSummary(current => current ? {
            ...current,
            flaggedExpenses: current.flaggedExpenses.filter(item => item._id !== insight._id)
          } : current);
        }
      }
      notifySuccess(label === "VALID_FLAG" ? "AI insight marked as valid." : "AI insight dismissed.");
    } catch (error) {
      setLoadError(error.response?.data?.error || "Could not save AI feedback.");
    } finally {
      setFeedbackSaving("");
    }
  };

  const reviewExpense = async (expense, status) => {
    try {
      await api.patch(`/admin/expenses/${expense._id}/review`, { status });
      setExpenses(current => current.map(item => item._id === expense._id ? { ...item, reviewStatus: status } : item));
      setSummary(current => current ? {
        ...current,
        flaggedExpenses: current.flaggedExpenses.filter(item => item._id !== expense._id)
      } : current);
    } catch (error) {
      setLoadError(error.response?.data?.error || "Could not review expense.");
    }
  };

  const savePaymentSettings = async event => {
    event.preventDefault();
    setPaymentSettingsSaving(true);
    setLoadError("");
    try {
      const response = await api.patch("/payments/config", { paymentConfig });
      setPaymentConfig(response.data.paymentConfig);
      setPaymentSettingsOpen(false);
      notifySuccess("Payment settings saved.");
    } catch (error) {
      setLoadError(error.response?.data?.error || "Could not save payment settings.");
    } finally {
      setPaymentSettingsSaving(false);
    }
  };

  const reviewPayment = async (decision, payment, reason = "") => {
    if (!payment) return;
    setReviewingPayment(String(payment._id));
    setLoadError("");
    try {
      await api.patch(`/payments/${payment._id}/review`, {
        decision,
        ...(decision === "REJECT" ? { rejectionReason: reason } : {})
      });
      setReviewTarget(null);
      setRejectionReason("");
      notifySuccess(decision === "APPROVE" ? "Payment approved." : "Payment rejected.");
      await loadWorkspace(true);
    } catch (error) {
      setLoadError(error.response?.data?.error || "Could not review payment.");
    } finally {
      setReviewingPayment("");
    }
  };

  if (loading) {
    return <Box sx={{ minHeight: 420, display: "grid", placeItems: "center" }}><CircularProgress color="success" /></Box>;
  }

  return (
    <Box sx={{ width: "100%", maxWidth: 1440, mx: "auto", px: { xs: 2, md: 4 }, py: { xs: 2, md: 4 } }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 3 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar sx={{ bgcolor: "primary.main", color: "primary.contrastText", width: 52, height: 52 }}>{user?.name?.[0]?.toUpperCase() || "N"}</Avatar>
          <Box sx={{ textAlign: "left" }}>
            <Typography variant="h4" fontWeight={850} letterSpacing="-.04em">Landlord workspace</Typography>
            <Typography color="text.secondary">Welcome, {user?.name || "Property owner"} · {month}</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="flex-end">
          <Button variant="outlined" onClick={() => setPaymentSettingsOpen(true)}>Payment Settings</Button>
          <Button variant="outlined" onClick={() => { setFormError(""); setCaretakerOpen(true); }}>+ Add Caretaker</Button>
          <Button variant="outlined" onClick={() => { setFormError(""); setTenantOpen(true); }}>+ Register Tenant</Button>
          <Button variant="contained" startIcon={<AddHomeWorkRoundedIcon />} onClick={() => { setFormError(""); setPropertyOpen(true); }}>Register New Property</Button>
        </Stack>
      </Box>

      {loadError && <Alert severity="warning" sx={{ mb: 2 }}>{loadError}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2 }}>{success}</Alert>}

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2.5, mb: 3 }}>
        <DashboardMetricCard icon={<ApartmentRoundedIcon />} label="Properties" value={metrics.totalProperties ?? properties.length} note={`${vacantCount} visible vacant units`} />
        <DashboardMetricCard icon={<GroupsRoundedIcon />} label="Tenants" value={metrics.totalTenants ?? "—"} note="Across your portfolio" />
        <DashboardMetricCard icon={<PaymentsRoundedIcon />} label="Rent collected" value={`KES ${grossCollected.toLocaleString()}`} note="Completed rent payments this month" />
        <DashboardMetricCard icon={<ReceiptLongRoundedIcon />} label="Allowable expenses" value={`KES ${Number(metrics.allowableExpenses || 0).toLocaleString()}`} note={`${monthlyExpenseCount} expense records this month`} />
      </Box>

      <Paper sx={{ p: 2.5, mb: 3, border: 1, borderColor: "divider" }}>
        <SectionTitle
          title="Pending payment approvals"
          description="Review M-Pesa SMS and uploaded proof before marking payments complete."
          action={<Chip size="small" color={pendingApprovals.length ? "warning" : "default"} label={pendingApprovals.length} />}
        />
        <Stack spacing={1}>
          {pendingApprovals.map(payment => (
            <Stack key={payment._id} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Box>
                <Typography fontWeight={750}>{payment.tenant?.name || "Tenant"} · {payment.property?.name || "Property"} · Unit {payment.unit?.number || "—"}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {payment.month} · {payment.mpesaReceiptNumber || "Proof image"} · KES {Number(payment.totalAmount || payment.amount || 0).toLocaleString()}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button size="small" color="error" disabled={Boolean(reviewingPayment)} onClick={() => { setReviewTarget(payment); setRejectionReason(""); }}>Reject</Button>
                <Button size="small" variant="contained" disabled={Boolean(reviewingPayment)} onClick={() => reviewPayment("APPROVE", payment)}>
                  {reviewingPayment === String(payment._id) ? "Saving…" : "Approve"}
                </Button>
              </Stack>
            </Stack>
          ))}
          {!pendingApprovals.length && <Typography color="text.secondary">No payments are waiting for approval.</Typography>}
        </Stack>
      </Paper>

      <Card sx={{ mb: 3, border: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <CardContent>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between" alignItems={{ md: "center" }}>
            <Box>
              <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 850, letterSpacing: ".12em" }}>KRA MONTHLY RENTAL INCOME (MRI) ESTIMATE</Typography>
              <Typography variant="h5" fontWeight={850}>KES {mriEstimate.toLocaleString(undefined, { maximumFractionDigits: 2 })}</Typography>
              <Typography variant="body2" color="text.secondary">Estimated 7.5% of monthly gross rent collected · confirm your filing with KRA or a tax professional.</Typography>
            </Box>
            <Stack direction="row" spacing={3}>
              <Box><Typography variant="caption" color="text.secondary">Gross rent collected</Typography><Typography fontWeight={750}>KES {grossCollected.toLocaleString()}</Typography></Box>
              <Box><Typography variant="caption" color="text.secondary">Allowable expenses tracked</Typography><Typography fontWeight={750}>KES {Number(metrics.allowableExpenses || 0).toLocaleString()}</Typography></Box>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <Paper sx={{ p: 2.5, height: "100%", border: 1, borderColor: "divider" }}>
              <SectionTitle title="Quick actions" description="Keep your portfolio up to date." />
              <Grid container spacing={1.5}>
                {[
                  ["Add a property", "Create a public listing and generate vacant units.", "Add property", () => { setFormError(""); setPropertyOpen(true); }],
                  ["Provision a caretaker", "Give a trusted team member access to assigned buildings.", "Add caretaker", () => { setFormError(""); setCaretakerOpen(true); }],
                  ["Onboard a tenant", "Assign an active tenant to a vacant unit.", "Register tenant", () => { setFormError(""); setTenantOpen(true); }]
                ].map(([title, description, actionLabel, action]) => (
                  <Grid size={{ xs: 12, md: 4 }} key={title}>
                    <Card variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Typography fontWeight={800}>{title}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: .75 }}>{description}</Typography>
                      </CardContent>
                      <CardActions sx={{ px: 2, pb: 2 }}>
                        <Button variant="contained" fullWidth onClick={action}>{actionLabel}</Button>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
              <Divider sx={{ my: 2.5 }} />
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                <Box>
                  <Typography fontWeight={800}>Recent rent payments</Typography>
                  <Typography variant="body2" color="text.secondary">Top 5 records for {month}.</Typography>
                </Box>
                <Button onClick={() => navigate("/portal/landlord/payments")}>View all</Button>
              </Stack>
              <Stack spacing={1}>
                {payments.slice(0, 5).map(payment => (
                  <Stack key={payment._id} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={700} noWrap>{payment.tenant?.name || "Tenant"} · {payment.property?.name || "Property"}</Typography>
                      <Typography variant="caption" color="text.secondary">Unit {payment.unit?.number || "—"}</Typography>
                    </Box>
                    <Stack alignItems="flex-end" spacing={.5} flexShrink={0}>
                      <Typography fontWeight={750}>KES {Number(payment.amount || 0).toLocaleString()}</Typography>
                      <Chip size="small" label={["completed", "paid"].includes(String(payment.status || "").toLowerCase()) ? "Paid" : payment.status || "Pending"} color={["completed", "paid"].includes(String(payment.status || "").toLowerCase()) ? "success" : "warning"} />
                      {["completed", "COMPLETED"].includes(payment.status) && (
                        <Button size="small" onClick={() => setReceiptPayment(payment)}>View Receipt</Button>
                      )}
                    </Stack>
                  </Stack>
                ))}
                {!payments.length && <Typography color="text.secondary">No payments recorded for this month.</Typography>}
              </Stack>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Paper sx={{ p: 2.5, height: "100%", border: 1, borderColor: "divider" }}>
              <SectionTitle title="Maintenance pulse" description="Recent tenant-reported issues and AI triage." />
              <Stack spacing={1.25}>
                {maintenanceInsights.slice(0, 3).map(request => (
                  <Box key={request._id} sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Typography fontWeight={700}>{request.property?.name || "Property"} · {request.unit?.number || "Unit"}</Typography>
                      <Chip size="small" label={request.aiUrgencyLevel || request.status} color={request.aiUrgencyLevel === "CRITICAL" ? "error" : "default"} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>{request.description}</Typography>
                    {request.aiCategory && <Typography variant="caption" color="text.secondary">AI: {request.aiCategory} · severity {request.aiSeverityScore}/10</Typography>}
                    {!!request.photos?.length && (
                      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                        {request.photos.map((photo, index) => {
                          const src = attachmentUrl(photo);
                          return (
                            <Box
                              component="img"
                              key={`${request._id}-photo-${index}`}
                              src={src}
                              alt={`Maintenance attachment ${index + 1}`}
                              onClick={() => setMaintenancePreview(src)}
                              sx={{ width: 64, height: 64, objectFit: "cover", borderRadius: 1, cursor: "pointer" }}
                            />
                          );
                        })}
                      </Stack>
                    )}
                  </Box>
                ))}
                {!maintenanceInsights.length && <Typography color="text.secondary">No maintenance reports yet.</Typography>}
              </Stack>
            </Paper>
            <Paper sx={{ p: 2.5, mt: 2.5, border: 1, borderColor: "divider" }}>
              <SectionTitle title="Property notices" description="Notices shared with your residents and caretakers." />
              <Stack spacing={1}>
                {notices.slice(0, 5).map(notice => (
                  <Box key={notice._id} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: .5 }}>
                      <Typography fontWeight={750}>{notice.senderName || "Property staff"}</Typography>
                      <Chip size="small" label={notice.senderRole || "Staff"} />
                    </Stack>
                    <Typography variant="body2">{notice.content}</Typography>
                  </Box>
                ))}
                {!notices.length && <Typography color="text.secondary">No notices yet.</Typography>}
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      <Dialog open={propertyOpen} onClose={() => !saving && setPropertyOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ p: 2.5 }}>Register a new property</DialogTitle>
        <Box component="form" onSubmit={submitProperty}>
          <DialogContent dividers sx={{ pt: 2 }}>
            <Stack spacing={2.5}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}><TextField label="Property name" required fullWidth value={propertyForm.name} onChange={event => setPropertyForm({ ...propertyForm, name: event.target.value })} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}><TextField label="City / Town" required fullWidth value={propertyForm.city} onChange={event => setPropertyForm({ ...propertyForm, city: event.target.value })} /></Grid>
                <Grid size={{ xs: 12 }}><TextField label="Neighborhood / address" fullWidth value={propertyForm.neighborhood} onChange={event => setPropertyForm({ ...propertyForm, neighborhood: event.target.value })} /></Grid>
                <Grid size={{ xs: 12 }}><TextField label="Description" multiline minRows={2} fullWidth value={propertyForm.description} onChange={event => setPropertyForm({ ...propertyForm, description: event.target.value })} /></Grid>
                <Grid size={{ xs: 12 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                    <Typography fontWeight={750}>Pin property location</Typography>
                    <Button onClick={useMyLocation}>Use My Location</Button>
                  </Stack>
                  <MapContainer center={mapPosition} zoom={15} style={{ height: 320, width: "100%", borderRadius: 12 }}>
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapLocationPicker
                      position={mapPosition}
                      onChange={location => setPropertyForm(current => ({ ...current, ...location }))}
                    />
                  </MapContainer>
                  <Typography variant="caption" color="text.secondary">
                    Selected coordinates: {propertyForm.latitude}, {propertyForm.longitude}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Typography fontWeight={750} sx={{ mb: 1 }}>Unit types and monthly rent</Typography>
                  <Stack spacing={1.5}>
                    {propertyForm.unitMix.map((mix, index) => (
                      <Stack key={index} direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }}>
                        <TextField
                          select
                          label="Unit type"
                          required
                          value={mix.unitType}
                          onChange={event => updateUnitMix(index, "unitType", event.target.value)}
                          sx={{ flex: 2 }}
                        >
                          {unitTypes.map(type => <MenuItem key={type} value={type}>{type}</MenuItem>)}
                        </TextField>
                        <TextField
                          label="Number of units"
                          type="number"
                          required
                          inputProps={{ min: 1, max: 100 }}
                          value={mix.count}
                          onChange={event => updateUnitMix(index, "count", event.target.value)}
                          sx={{ flex: 1 }}
                        />
                        <TextField
                          label="Monthly rent (KES)"
                          type="number"
                          required
                          inputProps={{ min: 1 }}
                          value={mix.monthlyRent}
                          onChange={event => updateUnitMix(index, "monthlyRent", event.target.value)}
                          sx={{ flex: 1 }}
                        />
                        {propertyForm.unitMix.length > 1 && (
                          <Button color="error" onClick={() => setPropertyForm(current => ({
                            ...current,
                            unitMix: current.unitMix.filter((_item, itemIndex) => itemIndex !== index)
                          }))}>Remove</Button>
                        )}
                      </Stack>
                    ))}
                    <Button
                      variant="outlined"
                      onClick={() => setPropertyForm(current => ({
                        ...current,
                        unitMix: [...current.unitMix, { unitType: "Studio", count: "1", monthlyRent: "" }]
                      }))}
                    >
                      Add unit type
                    </Button>
                  </Stack>
                </Grid>
                <Grid size={{ xs: 12 }}><TextField label="Property WhatsApp (optional)" fullWidth value={propertyForm.whatsappNumber} onChange={event => setPropertyForm({ ...propertyForm, whatsappNumber: event.target.value })} /></Grid>
              </Grid>
              <Box>
                <Typography fontWeight={750} sx={{ mb: .5 }}>Amenities</Typography>
                <Grid container>
                  {amenityOptions.map(amenity => (
                    <Grid size={{ xs: 6, sm: 4 }} key={amenity}>
                      <FormControlLabel
                        control={<Checkbox checked={propertyForm.amenities.includes(amenity)} onChange={event => setPropertyForm({
                          ...propertyForm,
                          amenities: event.target.checked
                            ? [...propertyForm.amenities, amenity]
                            : propertyForm.amenities.filter(value => value !== amenity)
                        })} />}
                        label={amenity}
                      />
                    </Grid>
                  ))}
                </Grid>
              </Box>
              <Button variant="outlined" component="label">
                Upload property photos
                <input hidden type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setPropertyForm({ ...propertyForm, photos: Array.from(event.target.files || []).slice(0, 10) })} />
              </Button>
              <Typography variant="caption" color="text.secondary">
                {propertyForm.photos.length ? `${propertyForm.photos.length} image(s) selected. First image will be the cover.` : "Up to 10 JPEG, PNG, or WebP images, 10 MB each."}
              </Typography>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5, gap: 1 }}>
            <Button onClick={() => setPropertyOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>{saving ? "Creating…" : "Create property and units"}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={caretakerOpen} onClose={() => !saving && setCaretakerOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ p: 2.5 }}>Add a caretaker</DialogTitle>
        <Box component="form" onSubmit={submitCaretaker}>
          <DialogContent dividers sx={{ pt: 2 }}>
            <Stack spacing={2.5}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField label="Full name" required value={caretakerForm.name} onChange={event => setCaretakerForm({ ...caretakerForm, name: event.target.value })} />
              <TextField label="Email" type="email" required value={caretakerForm.email} onChange={event => setCaretakerForm({ ...caretakerForm, email: event.target.value })} />
              <TextField label="Phone" required value={caretakerForm.phone} onChange={event => setCaretakerForm({ ...caretakerForm, phone: event.target.value })} />
              <TextField label="Temporary password" type="password" required inputProps={{ minLength: 8 }} value={caretakerForm.password} onChange={event => setCaretakerForm({ ...caretakerForm, password: event.target.value })} />
              <FormControl fullWidth required>
                <InputLabel id="caretaker-properties-label">Assigned properties</InputLabel>
                <Select
                  labelId="caretaker-properties-label"
                  multiple
                  value={caretakerForm.propertyIds}
                  label="Assigned properties"
                  onChange={event => setCaretakerForm({ ...caretakerForm, propertyIds: event.target.value })}
                  renderValue={ids => properties.filter(property => ids.includes(property._id)).map(property => property.name).join(", ")}
                >
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              {!properties.length && <Alert severity="info">Register a property before assigning a caretaker.</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5, gap: 1 }}>
            <Button onClick={() => setCaretakerOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !properties.length}>{saving ? "Creating…" : "Create caretaker"}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={tenantOpen} onClose={() => !saving && setTenantOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ p: 2.5 }}>Register a tenant</DialogTitle>
        <Box component="form" onSubmit={submitTenant}>
          <DialogContent dividers sx={{ pt: 2 }}>
            <Stack spacing={2.5}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField label="Full name" required value={tenantForm.name} onChange={event => setTenantForm({ ...tenantForm, name: event.target.value })} />
              <TextField label="Email" type="email" required value={tenantForm.email} onChange={event => setTenantForm({ ...tenantForm, email: event.target.value })} />
              <TextField label="Phone" required value={tenantForm.phone} onChange={event => setTenantForm({ ...tenantForm, phone: event.target.value })} />
              <TextField label="National ID (optional)" value={tenantForm.idNumber} onChange={event => setTenantForm({ ...tenantForm, idNumber: event.target.value })} />
              <TextField label="Temporary password" type="password" required inputProps={{ minLength: 8 }} value={tenantForm.password} onChange={event => setTenantForm({ ...tenantForm, password: event.target.value })} />
              <FormControl fullWidth required>
                <InputLabel id="tenant-property-label">Property</InputLabel>
                <Select labelId="tenant-property-label" label="Property" value={tenantForm.propertyId} onChange={event => {
                  setVacantUnits([]);
                  setTenantForm({ ...tenantForm, propertyId: event.target.value, unitId: "", rentAmount: "" });
                }}>
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth required disabled={!tenantForm.propertyId || vacantLoading || !vacantUnits.length}>
                <InputLabel id="tenant-unit-label">Vacant unit</InputLabel>
                <Select labelId="tenant-unit-label" label="Vacant unit" value={tenantForm.unitId} onChange={event => {
                  const unit = vacantUnits.find(candidate => String(candidate._id) === String(event.target.value));
                  setTenantForm({
                    ...tenantForm,
                    unitId: event.target.value,
                    rentAmount: String(unit?.monthlyRent || unit?.rentAmount || "")
                  });
                }}>
                  {vacantUnits.map(unit => <MenuItem key={unit._id} value={unit._id}>Unit {unit.number} · {unit.unitType || `${unit.bedrooms || 0} bedroom`} · KES {Number(unit.monthlyRent || unit.rentAmount || 0).toLocaleString()}</MenuItem>)}
                </Select>
              </FormControl>
              {vacantLoading && <CircularProgress size={24} />}
              {tenantForm.propertyId && !vacantLoading && !vacantUnits.length && <Alert severity="info">There are no vacant units at this property.</Alert>}
              <TextField label="Monthly rent (KES)" type="number" value={tenantForm.rentAmount} InputProps={{ readOnly: true }} />
              <TextField label="Lease period (months)" type="number" required inputProps={{ min: 1 }} value={tenantForm.leasePeriod} onChange={event => setTenantForm({ ...tenantForm, leasePeriod: event.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5, gap: 1 }}>
            <Button onClick={() => setTenantOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !vacantUnits.length}>{saving ? "Registering…" : "Create tenant account"}</Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog open={paymentSettingsOpen} onClose={() => !paymentSettingsSaving && setPaymentSettingsOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Payment Settings</DialogTitle>
        <Box component="form" onSubmit={savePaymentSettings}>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                select
                label="Payment channel"
                value={paymentConfig.channel || "MPESA_PAYBILL"}
                onChange={event => setPaymentConfig(current => ({ ...current, channel: event.target.value }))}
              >
                {[
                  ["MPESA_PAYBILL", "M-Pesa Paybill"],
                  ["MPESA_TILL", "M-Pesa Till"],
                  ["MPESA_PHONE", "M-Pesa phone"],
                  ["BANK_TRANSFER", "Bank transfer"]
                ].map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
              <TextField label="Account / Paybill number" value={paymentConfig.accountNumber || ""} onChange={event => setPaymentConfig(current => ({ ...current, accountNumber: event.target.value }))} />
              <TextField label="Account name" value={paymentConfig.accountName || ""} onChange={event => setPaymentConfig(current => ({ ...current, accountName: event.target.value }))} />
              <TextField label="KRA PIN" value={paymentConfig.kraPin || ""} onChange={event => setPaymentConfig(current => ({ ...current, kraPin: event.target.value }))} />
              <FormControlLabel
                control={<Switch checked={Boolean(paymentConfig.caretakerCanApprovePayments)} onChange={event => setPaymentConfig(current => ({ ...current, caretakerCanApprovePayments: event.target.checked }))} />}
                label="Allow assigned caretakers to approve payments"
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPaymentSettingsOpen(false)} disabled={paymentSettingsSaving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={paymentSettingsSaving}>{paymentSettingsSaving ? "Saving…" : "Save settings"}</Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog open={Boolean(reviewTarget)} onClose={() => !reviewingPayment && setReviewTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Reject payment proof</DialogTitle>
        <Box component="form" onSubmit={event => {
          event.preventDefault();
          reviewPayment("REJECT", reviewTarget, rejectionReason);
        }}>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {reviewTarget?.tenant?.name || "Tenant"} · {reviewTarget?.month}
            </Typography>
            <TextField
              label="Reason"
              required
              fullWidth
              multiline
              minRows={2}
              value={rejectionReason}
              onChange={event => setRejectionReason(event.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setReviewTarget(null)} disabled={Boolean(reviewingPayment)}>Cancel</Button>
            <Button type="submit" color="error" variant="contained" disabled={!rejectionReason.trim() || Boolean(reviewingPayment)}>
              {reviewingPayment ? "Saving…" : "Reject payment"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog open={Boolean(maintenancePreview)} onClose={() => setMaintenancePreview("")} maxWidth="lg" fullWidth>
        <DialogContent sx={{ p: 1 }}>
          {maintenancePreview && (
            <Box
              component="img"
              src={maintenancePreview}
              alt="Maintenance attachment preview"
              sx={{ display: "block", width: "100%", maxHeight: "85vh", objectFit: "contain" }}
            />
          )}
        </DialogContent>
      </Dialog>
      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        paymentConfig={paymentConfig}
        organizationName={paymentOrganizationName || user?.organizationName}
      />
    </Box>
  );
}
