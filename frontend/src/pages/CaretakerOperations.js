import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import api from "../api";

const operationTitles = {
  payments: "Tenant payments",
  notices: "Property notices",
  inquiries: "Viewing inquiries",
  expenses: "Property expenses",
  maintenance: "Maintenance requests"
};
const paymentStatus = status => ["completed", "paid"].includes(String(status || "").toLowerCase());

export default function CaretakerOperations() {
  const { section } = useParams();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payments, setPayments] = useState([]);
  const [notices, setNotices] = useState([]);
  const [leads, setLeads] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [properties, setProperties] = useState([]);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [units, setUnits] = useState([]);
  const [maintenanceForm, setMaintenanceForm] = useState({ tenantId: "", propertyId: "", unitId: "", description: "" });
  const [noticeForm, setNoticeForm] = useState({ propertyId: "", content: "" });
  const [expenseForm, setExpenseForm] = useState({ property: "", type: "Repair", description: "", amount: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (section === "payments") {
        const response = await api.get(`/payments?month=${month}`);
        setPayments(Array.isArray(response.data) ? response.data : []);
      } else if (section === "notices") {
        const [noticeResponse, propertyResponse] = await Promise.all([
          api.get("/caretaker/notices"),
          api.get("/caretaker/properties")
        ]);
        setNotices(Array.isArray(noticeResponse.data) ? noticeResponse.data : []);
        setProperties(Array.isArray(propertyResponse.data) ? propertyResponse.data : []);
      } else if (section === "inquiries") {
        const response = await api.get("/leads");
        setLeads(response.data.leads || []);
      } else if (section === "expenses") {
        const [expenseResponse, propertyResponse] = await Promise.all([
          api.get("/expenses"),
          api.get("/caretaker/properties")
        ]);
        setExpenses(Array.isArray(expenseResponse.data) ? expenseResponse.data : []);
        setProperties(Array.isArray(propertyResponse.data) ? propertyResponse.data : []);
      } else if (section === "maintenance") {
        const [maintenanceResponse, propertyResponse, tenantResponse, unitResponse] = await Promise.all([
          api.get("/caretaker/maintenance-requests"),
          api.get("/caretaker/properties"),
          api.get("/caretaker/tenants"),
          api.get("/caretaker/units")
        ]);
        setMaintenanceRequests(Array.isArray(maintenanceResponse.data) ? maintenanceResponse.data : []);
        setProperties(Array.isArray(propertyResponse.data) ? propertyResponse.data : []);
        setTenants(Array.isArray(tenantResponse.data) ? tenantResponse.data : []);
        setUnits(Array.isArray(unitResponse.data) ? unitResponse.data : []);
      } else {
        setError("This caretaker section was not found.");
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Could not load ${operationTitles[section] || "this section"}.`);
    } finally {
      setLoading(false);
    }
  }, [month, section]);

  useEffect(() => { loadSection(); }, [loadSection]);

  const updateLeadStatus = async (lead, status) => {
    try {
      const response = await api.patch(`/leads/${lead._id}/status`, { status });
      setLeads(current => current.map(item => item._id === lead._id ? response.data : item));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not update viewing inquiry.");
    }
  };

  const createNotice = async event => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await api.post("/caretaker/notices", noticeForm);
      setNotices(current => [response.data, ...current]);
      setNoticeForm({ propertyId: "", content: "" });
      setNoticeOpen(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not send property notice.");
    } finally {
      setSaving(false);
    }
  };

  const createExpense = async event => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await api.post("/expenses", {
        ...expenseForm,
        amount: Number(expenseForm.amount)
      });
      setExpenses(current => [response.data.expense, ...current]);
      setExpenseForm({ property: "", type: "Repair", description: "", amount: "" });
      setExpenseOpen(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not record expense.");
    } finally {
      setSaving(false);
    }
  };

  const createMaintenance = async event => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await api.post("/caretaker/maintenance-requests", maintenanceForm);
      setMaintenanceRequests(current => [response.data, ...current]);
      setMaintenanceForm({ tenantId: "", propertyId: "", unitId: "", description: "" });
      setMaintenanceOpen(false);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not log maintenance request.");
    } finally {
      setSaving(false);
    }
  };

  if (!operationTitles[section]) {
    return <Alert severity="error">This caretaker section was not found.</Alert>;
  }

  return (
    <Box sx={{ width: "100%", maxWidth: 1200, mx: "auto", py: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={800}>{operationTitles[section]}</Typography>
          <Typography color="text.secondary">Assigned properties only</Typography>
        </Box>
        {section === "notices" && <Button variant="contained" onClick={() => setNoticeOpen(true)}>Send notice</Button>}
        {section === "expenses" && <Button variant="contained" onClick={() => setExpenseOpen(true)}>Record expense</Button>}
        {section === "maintenance" && <Button variant="contained" onClick={() => setMaintenanceOpen(true)}>Log maintenance</Button>}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <Typography color="text.secondary">Loading {operationTitles[section].toLowerCase()}…</Typography>
      ) : (
        <>
          {section === "payments" && (
            <>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
                <TextField
                  select
                  label="Month filter"
                  value={month === "ALL" ? "ALL" : "SPECIFIC"}
                  onChange={event => setMonth(event.target.value === "ALL" ? "ALL" : new Date().toISOString().slice(0, 7))}
                  sx={{ width: { xs: "100%", sm: 220 } }}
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
                    sx={{ width: { xs: "100%", sm: 220 } }}
                    InputLabelProps={{ shrink: true }}
                  />
                )}
              </Stack>
              <Paper sx={{ overflowX: "auto" }}>
                <Table sx={{ minWidth: 640 }}>
                  <TableHead><TableRow><TableCell>Tenant</TableCell><TableCell>Property / unit</TableCell><TableCell>Items</TableCell><TableCell>Method / proof reference</TableCell><TableCell align="right">Amount</TableCell><TableCell align="center">Status</TableCell><TableCell>Billing month</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
                  <TableBody>
                    {payments.map(payment => (
                      <TableRow key={payment._id}>
                        <TableCell>{payment.tenant?.name || "Tenant"}</TableCell>
                        <TableCell>{payment.property?.name || "—"} · {payment.unit?.number || "—"}</TableCell>
                        <TableCell>{payment.items?.length ? payment.items.map(item => item.description).join(", ") : payment.paymentCategory || payment.type || "Rent"}</TableCell>
                        <TableCell>{payment.paymentMethod === "manual" ? payment.manualProofReference : "M-Pesa"}</TableCell>
                        <TableCell align="right">KES {Number(payment.totalAmount || payment.amount || 0).toLocaleString()}</TableCell>
                        <TableCell align="center"><Chip size="small" label={paymentStatus(payment.status) ? "Paid" : payment.status} color={paymentStatus(payment.status) ? "success" : "warning"} /></TableCell>
                        <TableCell>{payment.month}</TableCell>
                        <TableCell>{payment.createdAt ? new Date(payment.createdAt).toLocaleDateString() : "—"}</TableCell>
                      </TableRow>
                    ))}
                    {!payments.length && <TableRow><TableCell colSpan={8}>No payments for {month === "ALL" ? "any month" : month}.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </Paper>
            </>
          )}

          {section === "notices" && (
            <Stack spacing={1.5}>
              {notices.map(notice => (
                <Paper key={notice._id} sx={{ p: 2 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
                    <Typography fontWeight={700}>{notice.property?.name || "Property"}</Typography>
                    <Typography variant="caption" color="text.secondary">{notice.createdAt ? new Date(notice.createdAt).toLocaleDateString() : ""}</Typography>
                  </Stack>
                  <Typography sx={{ mt: 1 }}>{notice.content}</Typography>
                </Paper>
              ))}
              {!notices.length && <Typography color="text.secondary">No notices have been sent to assigned properties.</Typography>}
            </Stack>
          )}

          {section === "inquiries" && (
            <Paper sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 720 }}>
                <TableHead><TableRow><TableCell>Interested renter</TableCell><TableCell>Property / unit</TableCell><TableCell>Phone</TableCell><TableCell align="center">Status</TableCell></TableRow></TableHead>
                <TableBody>
                  {leads.map(lead => (
                    <TableRow key={lead._id}>
                      <TableCell>{lead.name}<Typography variant="caption" display="block" color="text.secondary">{lead.email}</Typography></TableCell>
                      <TableCell>{lead.property?.name || "—"} · {lead.unit?.number || "—"}</TableCell>
                      <TableCell>{lead.phone}</TableCell>
                      <TableCell align="center">
                        <Select size="small" value={lead.status} onChange={event => updateLeadStatus(lead, event.target.value)}>
                          {["NEW", "CONTACTED", "VIEWING", "CLOSED"].map(status => <MenuItem key={status} value={status}>{status}</MenuItem>)}
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!leads.length && <TableRow><TableCell colSpan={4}>No viewing inquiries for assigned properties.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Paper>
          )}

          {section === "expenses" && (
            <Paper sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 640 }}>
                <TableHead><TableRow><TableCell>Property</TableCell><TableCell>Description</TableCell><TableCell align="right">Amount</TableCell><TableCell align="center">Review</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
                <TableBody>
                  {expenses.map(expense => (
                    <TableRow key={expense._id}>
                      <TableCell>{expense.property?.name || properties.find(property => String(property._id) === String(expense.property?._id || expense.property))?.name || "—"}</TableCell>
                      <TableCell>{expense.description || expense.type}</TableCell>
                      <TableCell align="right">KES {Number(expense.amount || 0).toLocaleString()}</TableCell>
                      <TableCell align="center"><Chip size="small" label={expense.reviewStatus || "PENDING"} variant="outlined" /></TableCell>
                      <TableCell>{expense.date ? new Date(expense.date).toLocaleDateString() : "—"}</TableCell>
                    </TableRow>
                  ))}
                  {!expenses.length && <TableRow><TableCell colSpan={5}>No expenses recorded.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Paper>
          )}
          {section === "maintenance" && (
            <Stack spacing={1.5}>
              {maintenanceRequests.map(request => (
                <Paper key={request._id} sx={{ p: 2 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={1}>
                    <Box>
                      <Typography fontWeight={750}>{request.property?.name || "Property"} · Unit {request.unit?.number || "—"}</Typography>
                      <Typography variant="body2" color="text.secondary">{request.description}</Typography>
                    </Box>
                    <Chip size="small" label={request.status || "pending"} color={request.status === "completed" ? "success" : "warning"} />
                  </Stack>
                </Paper>
              ))}
              {!maintenanceRequests.length && <Typography color="text.secondary">No maintenance requests found.</Typography>}
            </Stack>
          )}
        </>
      )}

      <Dialog open={maintenanceOpen} onClose={() => !saving && setMaintenanceOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={createMaintenance}>
          <DialogTitle>Log maintenance request</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <FormControl fullWidth required>
                <InputLabel id="maintenance-property-label">Property</InputLabel>
                <Select
                  labelId="maintenance-property-label"
                  label="Property"
                  value={maintenanceForm.propertyId}
                  onChange={event => setMaintenanceForm({ tenantId: "", propertyId: event.target.value, unitId: "", description: maintenanceForm.description })}
                >
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth required disabled={!maintenanceForm.propertyId}>
                <InputLabel id="maintenance-tenant-label">Tenant</InputLabel>
                <Select
                  labelId="maintenance-tenant-label"
                  label="Tenant"
                  value={maintenanceForm.tenantId}
                  onChange={event => {
                    const tenant = tenants.find(item => String(item.user?._id || item.user) === String(event.target.value));
                    setMaintenanceForm(current => ({
                      ...current,
                      tenantId: event.target.value,
                      unitId: tenant?.unitId?._id || tenant?.unitId || ""
                    }));
                  }}
                >
                  {tenants
                    .filter(tenant => String(tenant.propertyId?._id || tenant.propertyId) === String(maintenanceForm.propertyId))
                    .map(tenant => (
                      <MenuItem key={tenant._id} value={tenant.user?._id || tenant.user}>
                        {tenant.name} · Unit {tenant.unitId?.number || "—"}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
              <FormControl fullWidth required disabled>
                <InputLabel id="maintenance-unit-label">Unit</InputLabel>
                <Select labelId="maintenance-unit-label" label="Unit" value={maintenanceForm.unitId}>
                  {units
                    .filter(unit => String(unit.property?._id || unit.property) === String(maintenanceForm.propertyId))
                    .map(unit => <MenuItem key={unit._id} value={unit._id}>Unit {unit.number}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Issue description" required multiline minRows={3} value={maintenanceForm.description} onChange={event => setMaintenanceForm(current => ({ ...current, description: event.target.value }))} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setMaintenanceOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !maintenanceForm.tenantId || !maintenanceForm.unitId || !maintenanceForm.description.trim()}>
              {saving ? "Logging…" : "Log maintenance"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={noticeOpen} onClose={() => !saving && setNoticeOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={createNotice}>
          <DialogTitle>Send a property notice</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <FormControl fullWidth required>
                <InputLabel id="notice-property-label">Property</InputLabel>
                <Select
                  labelId="notice-property-label"
                  label="Property"
                  value={noticeForm.propertyId}
                  onChange={event => setNoticeForm(current => ({ ...current, propertyId: event.target.value }))}
                >
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Notice" required multiline minRows={3} value={noticeForm.content} onChange={event => setNoticeForm(current => ({ ...current, content: event.target.value }))} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setNoticeOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !properties.length}>{saving ? "Sending…" : "Send notice"}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={expenseOpen} onClose={() => !saving && setExpenseOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={createExpense}>
          <DialogTitle>Record a property expense</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <FormControl fullWidth required>
                <InputLabel id="expense-property-label">Property</InputLabel>
                <Select
                  labelId="expense-property-label"
                  label="Property"
                  value={expenseForm.property}
                  onChange={event => setExpenseForm(current => ({ ...current, property: event.target.value }))}
                >
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel id="expense-type-label">Expense type</InputLabel>
                <Select labelId="expense-type-label" label="Expense type" value={expenseForm.type} onChange={event => setExpenseForm(current => ({ ...current, type: event.target.value }))}>
                  {["Repair", "Upgrade", "Utility", "Other"].map(type => <MenuItem key={type} value={type}>{type}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Description" required value={expenseForm.description} onChange={event => setExpenseForm(current => ({ ...current, description: event.target.value }))} />
              <TextField label="Amount (KES)" type="number" inputProps={{ min: 1 }} required value={expenseForm.amount} onChange={event => setExpenseForm(current => ({ ...current, amount: event.target.value }))} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setExpenseOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving || !properties.length}>{saving ? "Saving…" : "Save expense"}</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
