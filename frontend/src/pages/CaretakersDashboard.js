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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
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
import { useAuth } from "../context/AuthContext";
import DashboardMetricCard from "../components/DashboardMetricCard";
import ReceiptModal from "../components/ReceiptModal";
import { sumCompletedRentPayments } from "../utils/dashboardMetrics";

const isPaid = status => ["completed", "paid"].includes(String(status || "").toLowerCase());
const emptyTenant = { name: "", email: "", phone: "", idNumber: "", password: "", propertyId: "", unitId: "", rentAmount: "", leasePeriod: "12" };
const emptyPaymentConfig = { caretakerCanApprovePayments: false };
const attachmentUrl = path => {
  if (!path || !path.startsWith("/uploads")) return path;
  const apiBase = process.env.REACT_APP_API_BASE_URL || process.env.REACT_APP_API_URL || window.location.origin;
  return `${apiBase.replace(/\/api\/?$/, "").replace(/\/$/, "")}${path}`;
};

export default function CaretakersDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth() || {};
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [stats, setStats] = useState({});
  const [payments, setPayments] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState(emptyPaymentConfig);
  const [paymentOrganizationName, setPaymentOrganizationName] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewingPayment, setReviewingPayment] = useState("");
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [properties, setProperties] = useState([]);
  const [maintenanceCount, setMaintenanceCount] = useState(0);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [notices, setNotices] = useState([]);
  const [tenantOpen, setTenantOpen] = useState(false);
  const [tenantForm, setTenantForm] = useState(emptyTenant);
  const [vacantUnits, setVacantUnits] = useState([]);
  const [vacantLoading, setVacantLoading] = useState(false);
  const [savingTenant, setSavingTenant] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [maintenancePreview, setMaintenancePreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      api.get(`/caretaker/stats?month=${month}`),
      api.get(`/caretaker/payments?month=${month}`),
      api.get("/caretaker/properties"),
      api.get("/caretaker/maintenance-requests"),
      api.get("/notices"),
      api.get("/payments/config")
    ]);

    const failures = [];
    if (results[0].status === "fulfilled") setStats(results[0].value.data || {});
    else failures.push("dashboard metrics");
    if (results[1].status === "fulfilled") setPayments(Array.isArray(results[1].value.data) ? results[1].value.data : []);
    else failures.push("payments");
    if (results[2].status === "fulfilled") {
      const propertyRows = Array.isArray(results[2].value.data) ? results[2].value.data : [];
      const assignedIds = Array.isArray(user?.assignedPropertyIds) && user.assignedPropertyIds.length
        ? user.assignedPropertyIds
        : Array.isArray(user?.propertyIds) ? user.propertyIds : [];
      const assignedProperties = assignedIds.length
        ? propertyRows.filter(property => assignedIds.some(id => String(id) === String(property._id)))
        : propertyRows;
      setProperties(assignedProperties);
      setTenantForm(current => ({
        ...current,
        propertyId: assignedProperties.some(property => String(property._id) === String(current.propertyId))
          ? current.propertyId
          : assignedProperties.length === 1 ? assignedProperties[0]._id : ""
      }));
    } else failures.push("assigned properties");
    if (results[3].status === "fulfilled") {
      const data = results[3].value.data;
      setMaintenanceCount(Array.isArray(data) ? data.length : 0);
      setMaintenanceRequests(Array.isArray(data) ? data : []);
    } else failures.push("maintenance requests");
    if (results[4].status === "fulfilled") setNotices(Array.isArray(results[4].value.data) ? results[4].value.data : []);
    else failures.push("notices");
    if (results[5].status === "fulfilled") {
      const configResponse = results[5].value.data;
      const nextPaymentConfig = configResponse.paymentConfig || emptyPaymentConfig;
      setPaymentConfig(nextPaymentConfig);
      setPaymentOrganizationName(configResponse.organizationName || "");
      if (nextPaymentConfig.caretakerCanApprovePayments) {
        try {
          const approvalResponse = await api.get("/payments?month=ALL&status=PENDING_APPROVAL");
          setPendingApprovals(Array.isArray(approvalResponse.data) ? approvalResponse.data : []);
        } catch {
          failures.push("payment approvals");
        }
      } else {
        setPendingApprovals([]);
      }
    } else failures.push("payment settings");
    if (failures.length) setError(`Could not load ${failures.join(", ")}.`);
    setLoading(false);
  }, [month, user]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  useEffect(() => {
    if (!tenantOpen || !tenantForm.propertyId) {
      setVacantUnits([]);
      return;
    }
    let active = true;
    setVacantLoading(true);
    api.get(`/properties/${tenantForm.propertyId}/units/vacant`)
      .then(response => {
        if (active) setVacantUnits(response.data.units || []);
      })
      .catch(requestError => {
        if (active) {
          setVacantUnits([]);
          setFormError(requestError.response?.data?.error || "Could not load vacant units.");
        }
      })
      .finally(() => { if (active) setVacantLoading(false); });
    return () => { active = false; };
  }, [tenantOpen, tenantForm.propertyId]);

  const submitTenant = async event => {
    event.preventDefault();
    const unit = vacantUnits.find(candidate => String(candidate._id) === String(tenantForm.unitId));
    if (!unit) {
      setFormError("Select a vacant unit assigned to your property.");
      return;
    }
    setSavingTenant(true);
    setFormError("");
    try {
      await api.post("/auth/create-tenant", {
        ...tenantForm,
        unitType: unit.unitType || (unit.bedrooms === 0 ? "Bedsitter" : `${unit.bedrooms}-Bed`),
        rentAmount: Number(tenantForm.rentAmount || unit.monthlyRent || unit.rentAmount || 0),
        paymentStatus: "Pending"
      });
      setTenantOpen(false);
      setTenantForm({ ...emptyTenant, propertyId: properties.length === 1 ? properties[0]._id : "" });
      setVacantUnits([]);
      setSuccess("Tenant account created and assigned to the selected unit.");
      await loadDashboard();
    } catch (requestError) {
      setFormError(requestError.response?.data?.error || requestError.response?.data?.message || "Could not register tenant.");
    } finally {
      setSavingTenant(false);
    }
  };

  const reviewPayment = async (decision, payment, reason = "") => {
    if (!payment) return;
    setReviewingPayment(String(payment._id));
    setError("");
    try {
      await api.patch(`/payments/${payment._id}/review`, {
        decision,
        ...(decision === "REJECT" ? { rejectionReason: reason } : {})
      });
      setReviewTarget(null);
      setRejectionReason("");
      setSuccess(decision === "APPROVE" ? "Payment approved." : "Payment rejected.");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not review payment.");
    } finally {
      setReviewingPayment("");
    }
  };

  const actions = [
    { title: "Register Tenant", description: "Create a tenant account and assign a vacant unit.", label: "Register tenant", path: "/register-tenant", onClick: () => { setFormError(""); setTenantOpen(true); }, icon: <GroupsRoundedIcon /> },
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
          <Button variant="contained" onClick={() => { setFormError(""); setTenantOpen(true); }}>Register tenant</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2 }}>{success}</Alert>}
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

      {paymentConfig.caretakerCanApprovePayments && (
        <Paper sx={{ p: 2.5, mb: 3, border: 1, borderColor: "divider" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Box>
              <Typography variant="h6" fontWeight={800}>Pending Approvals</Typography>
              <Typography variant="body2" color="text.secondary">Review tenant M-Pesa SMS and proof submissions.</Typography>
            </Box>
            <Chip size="small" color={pendingApprovals.length ? "warning" : "default"} label={pendingApprovals.length} />
          </Stack>
          <Stack spacing={1}>
            {pendingApprovals.map(payment => (
              <Stack key={payment._id} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Box>
                  <Typography fontWeight={750}>{payment.tenant?.name || "Tenant"} · Unit {payment.unit?.number || "—"}</Typography>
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
      )}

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
                  <Button fullWidth variant="contained" onClick={action.onClick || (() => navigate(action.path))}>{action.label}</Button>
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
                  {isPaid(payment.status) && <Button size="small" onClick={() => setReceiptPayment(payment)}>View Receipt</Button>}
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
                            sx={{ width: 56, height: 56, objectFit: "cover", borderRadius: 1, cursor: "pointer" }}
                          />
                        );
                      })}
                    </Stack>
                  )}
                </Box>
                <Chip size="small" label={request.status || "pending"} color={request.status === "completed" ? "success" : "warning"} />
              </Stack>
            ))}
            {!maintenanceRequests.length && <Typography color="text.secondary">No open maintenance tickets.</Typography>}
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2" fontWeight={800}>Recent notices</Typography>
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
      </Box>
      <Dialog open={tenantOpen} onClose={() => !savingTenant && setTenantOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Register a tenant</DialogTitle>
        <Box component="form" onSubmit={submitTenant}>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField label="Full name" required value={tenantForm.name} onChange={event => setTenantForm(current => ({ ...current, name: event.target.value }))} />
              <TextField label="Email" type="email" required value={tenantForm.email} onChange={event => setTenantForm(current => ({ ...current, email: event.target.value }))} />
              <TextField label="Phone" required value={tenantForm.phone} onChange={event => setTenantForm(current => ({ ...current, phone: event.target.value }))} />
              <TextField label="National ID (optional)" value={tenantForm.idNumber} onChange={event => setTenantForm(current => ({ ...current, idNumber: event.target.value }))} />
              <TextField label="Temporary password" type="password" required inputProps={{ minLength: 8 }} value={tenantForm.password} onChange={event => setTenantForm(current => ({ ...current, password: event.target.value }))} />
              <FormControl fullWidth required>
                <InputLabel id="caretaker-tenant-property-label">Property</InputLabel>
                <Select
                  labelId="caretaker-tenant-property-label"
                  label="Property"
                  value={tenantForm.propertyId}
                  onChange={event => {
                    setVacantUnits([]);
                    setTenantForm(current => ({ ...current, propertyId: event.target.value, unitId: "", rentAmount: "" }));
                  }}
                >
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth required disabled={!tenantForm.propertyId || vacantLoading || !vacantUnits.length}>
                <InputLabel id="caretaker-tenant-unit-label">Vacant unit</InputLabel>
                <Select
                  labelId="caretaker-tenant-unit-label"
                  label="Vacant unit"
                  value={tenantForm.unitId}
                  onChange={event => {
                    const unit = vacantUnits.find(candidate => String(candidate._id) === String(event.target.value));
                    setTenantForm(current => ({
                      ...current,
                      unitId: event.target.value,
                      rentAmount: String(unit?.monthlyRent || unit?.rentAmount || "")
                    }));
                  }}
                >
                  {vacantUnits.map(unit => <MenuItem key={unit._id} value={unit._id}>Unit {unit.number} · {unit.unitType || "Unit"} · KES {Number(unit.monthlyRent || unit.rentAmount || 0).toLocaleString()}</MenuItem>)}
                </Select>
              </FormControl>
              {vacantLoading && <CircularProgress size={24} />}
              {tenantForm.propertyId && !vacantLoading && !vacantUnits.length && <Alert severity="info">No vacant units are available at this property.</Alert>}
              <TextField label="Monthly rent (KES)" type="number" value={tenantForm.rentAmount} InputProps={{ readOnly: true }} />
              <TextField label="Lease period (months)" type="number" required inputProps={{ min: 1 }} value={tenantForm.leasePeriod} onChange={event => setTenantForm(current => ({ ...current, leasePeriod: event.target.value }))} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setTenantOpen(false)} disabled={savingTenant}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingTenant || vacantLoading || !vacantUnits.length}>
              {savingTenant ? "Registering…" : "Create tenant account"}
            </Button>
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
          {maintenancePreview && <Box component="img" src={maintenancePreview} alt="Maintenance attachment preview" sx={{ display: "block", width: "100%", maxHeight: "85vh", objectFit: "contain" }} />}
        </DialogContent>
      </Dialog>
      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        paymentConfig={paymentConfig}
        organizationName={paymentOrganizationName}
      />
    </Box>
  );
}
