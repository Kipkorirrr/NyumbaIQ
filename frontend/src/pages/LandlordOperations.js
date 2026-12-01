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

const sectionTitles = {
  properties: "Property portfolio",
  inquiries: "Viewing inquiries",
  payments: "Rent payments",
  expenses: "Property expenses",
  insights: "AI insights"
};
const feedbackTargets = [
  ["tenantRiskScores", "TENANT_RISK"],
  ["flaggedExpenses", "EXPENSE_ANOMALY"],
  ["maintenanceInsights", "MAINTENANCE_TRIAGE"]
];
const currentMonth = () => new Date().toISOString().slice(0, 7);

export default function LandlordOperations() {
  const { section } = useParams();
  const [month, setMonth] = useState(currentMonth());
  const [properties, setProperties] = useState([]);
  const [units, setUnits] = useState([]);
  const [leads, setLeads] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({});
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ property: "", type: "Repair", description: "", amount: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (section === "properties") {
        const [propertyResponse, unitResponse] = await Promise.all([
          api.get("/properties"),
          api.get("/units")
        ]);
        setProperties(propertyResponse.data.properties || []);
        setUnits(Array.isArray(unitResponse.data) ? unitResponse.data : []);
      } else if (section === "inquiries") {
        const response = await api.get("/leads");
        setLeads(response.data.leads || []);
      } else if (section === "payments") {
        const response = await api.get(`/payments?month=${month}`);
        setPayments(Array.isArray(response.data) ? response.data : []);
      } else if (section === "expenses") {
        const [expenseResponse, propertyResponse] = await Promise.all([
          api.get("/expenses"),
          api.get("/properties")
        ]);
        setExpenses(Array.isArray(expenseResponse.data) ? expenseResponse.data : []);
        setProperties(propertyResponse.data.properties || []);
      } else if (section === "insights") {
        const response = await api.get(`/admin/executive-summary?month=${month}`);
        setSummary(response.data || {});
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Could not load ${sectionTitles[section] || "this section"}.`);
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

  const saveFeedback = async (targetType, item, label) => {
    const targetId = targetType === "TENANT_RISK" ? item.tenantId : item._id;
    const prediction = targetType === "TENANT_RISK"
      ? Number(item.probability || 0)
      : targetType === "EXPENSE_ANOMALY"
        ? Math.min(1, Math.max(0, Number(item.aiAudit?.riskScore || 0)))
        : Math.min(1, Math.max(0, Number(item.aiSeverityScore || 0) / 10));
    const savingKey = `${targetType}-${targetId}-${label}`;
    setSaving(savingKey);
    setError("");
    try {
      await api.post("/ai/feedback", {
        targetType,
        ...(targetType === "TENANT_RISK" ? { tenantId: item.tenantId } : {}),
        ...(targetType === "EXPENSE_ANOMALY" ? { expenseId: item._id } : {}),
        ...(targetType === "MAINTENANCE_TRIAGE" ? { maintenanceId: item._id } : {}),
        label,
        prediction,
        reason: item.description || item.aiCategory || null,
        modelName: targetType === "TENANT_RISK" ? "delinquency" : targetType.toLowerCase()
      });
      if (label === "DISMISS") {
        const key = targetType === "TENANT_RISK" ? "tenantRiskScores"
          : targetType === "EXPENSE_ANOMALY" ? "flaggedExpenses" : "maintenanceInsights";
        const id = targetType === "TENANT_RISK" ? item.tenantId : item._id;
        setSummary(current => ({
          ...current,
          [key]: (current[key] || []).filter(entry =>
            (targetType === "TENANT_RISK" ? entry.tenantId : entry._id) !== id
          )
        }));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not save AI feedback.");
    } finally {
      setSaving("");
    }
  };

  const approveExpense = async expense => {
    setSaving(`expense-${expense._id}`);
    setError("");
    try {
      await api.patch(`/admin/expenses/${expense._id}/review`, { status: "APPROVED" });
      setExpenses(current => current.map(item => item._id === expense._id
        ? { ...item, reviewStatus: "APPROVED" }
        : item
      ));
      setSummary(current => ({
        ...current,
        flaggedExpenses: (current.flaggedExpenses || []).filter(item => item._id !== expense._id)
      }));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not approve expense.");
    } finally {
      setSaving("");
    }
  };

  const createExpense = async event => {
    event.preventDefault();
    setSaving("expense");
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
      setSaving("");
    }
  };

  if (!sectionTitles[section]) return <Alert severity="error">This landlord section was not found.</Alert>;

  return (
    <Box sx={{ width: "100%", maxWidth: 1200, mx: "auto", py: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={800}>{sectionTitles[section]}</Typography>
          <Typography color="text.secondary">Your organization portfolio</Typography>
        </Box>
        {section === "expenses" && <Button variant="contained" onClick={() => setExpenseOpen(true)}>Record expense</Button>}
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? (
        <Typography color="text.secondary">Loading {sectionTitles[section].toLowerCase()}…</Typography>
      ) : (
        <>
          {section === "properties" && (
            <Paper sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 680 }}>
                <TableHead><TableRow><TableCell>Property</TableCell><TableCell>City / neighborhood</TableCell><TableCell align="center">Listing</TableCell><TableCell align="right">Units</TableCell><TableCell align="right">Vacant</TableCell></TableRow></TableHead>
                <TableBody>
                  {properties.map(property => {
                    const propertyUnits = units.filter(unit => String(unit.property?._id || unit.property) === String(property._id));
                    const vacant = propertyUnits.filter(unit => !unit.isOccupied && unit.status === "VACANT").length;
                    return (
                      <TableRow key={property._id}>
                        <TableCell>{property.name}</TableCell>
                        <TableCell>{[property.city, property.address].filter(Boolean).join(" · ") || "—"}</TableCell>
                        <TableCell align="center"><Chip size="small" label={property.isPublicListed ? "Public" : "Private"} color={property.isPublicListed ? "success" : "default"} /></TableCell>
                        <TableCell align="right">{propertyUnits.length}</TableCell>
                        <TableCell align="right">{vacant}</TableCell>
                      </TableRow>
                    );
                  })}
                  {!properties.length && <TableRow><TableCell colSpan={5}>No properties yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Paper>
          )}

          {section === "inquiries" && (
            <Paper sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 720 }}>
                <TableHead><TableRow><TableCell>Interested renter</TableCell><TableCell>Property / unit</TableCell><TableCell>Request</TableCell><TableCell>Contact</TableCell><TableCell align="center">Status</TableCell></TableRow></TableHead>
                <TableBody>
                  {leads.map(lead => (
                    <TableRow key={lead._id}>
                      <TableCell>{lead.name}<Typography variant="caption" display="block" color="text.secondary">{lead.email}</Typography></TableCell>
                      <TableCell>{lead.property?.name || "—"} · {lead.unit?.number || "—"}</TableCell>
                      <TableCell>{lead.requestType}</TableCell>
                      <TableCell>{lead.phone}</TableCell>
                      <TableCell align="center">
                        <Select size="small" value={lead.status} onChange={event => updateLeadStatus(lead, event.target.value)}>
                          {["NEW", "CONTACTED", "VIEWING", "CLOSED"].map(status => <MenuItem key={status} value={status}>{status}</MenuItem>)}
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!leads.length && <TableRow><TableCell colSpan={5}>No viewing inquiries received yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Paper>
          )}

          {section === "payments" && (
            <>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
                <TextField
                  select
                  label="Month filter"
                  value={month === "ALL" ? "ALL" : "SPECIFIC"}
                  onChange={event => setMonth(event.target.value === "ALL" ? "ALL" : currentMonth())}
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
                    InputLabelProps={{ shrink: true }}
                    sx={{ width: { xs: "100%", sm: 220 } }}
                  />
                )}
              </Stack>
              <Paper sx={{ overflowX: "auto" }}>
                <Table sx={{ minWidth: 650 }}>
                  <TableHead><TableRow><TableCell>Tenant</TableCell><TableCell>Property / unit</TableCell><TableCell>Items</TableCell><TableCell>Method / proof reference</TableCell><TableCell align="right">Amount</TableCell><TableCell align="center">Status</TableCell><TableCell>Billing month</TableCell></TableRow></TableHead>
                  <TableBody>
                    {payments.map(payment => (
                      <TableRow key={payment._id}>
                        <TableCell>{payment.tenant?.name || "Tenant"}</TableCell>
                        <TableCell>{payment.property?.name || "—"} · {payment.unit?.number || "—"}</TableCell>
                        <TableCell>{payment.items?.length ? payment.items.map(item => item.description).join(", ") : payment.paymentCategory || payment.type || "Rent"}</TableCell>
                        <TableCell>{payment.paymentMethod === "manual" ? payment.manualProofReference : "M-Pesa"}</TableCell>
                        <TableCell align="right">KES {Number(payment.totalAmount || payment.amount || 0).toLocaleString()}</TableCell>
                        <TableCell align="center"><Chip size="small" label={["completed", "paid"].includes(String(payment.status || "").toLowerCase()) ? "Paid" : payment.status} color={["completed", "paid"].includes(String(payment.status || "").toLowerCase()) ? "success" : "warning"} /></TableCell>
                        <TableCell>{payment.month}</TableCell>
                      </TableRow>
                    ))}
                    {!payments.length && <TableRow><TableCell colSpan={7}>No payments recorded for {month === "ALL" ? "any month" : month}.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </Paper>
            </>
          )}

          {section === "expenses" && (
            <Paper sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 640 }}>
                <TableHead><TableRow><TableCell>Property</TableCell><TableCell>Description</TableCell><TableCell align="right">Amount</TableCell><TableCell align="center">Review</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
                <TableBody>
                  {expenses.map(expense => (
                    <TableRow key={expense._id}>
                      <TableCell>{expense.property?.name || "—"}</TableCell>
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

          {section === "insights" && (
            <Stack spacing={2}>
              {feedbackTargets.map(([key, targetType]) => (
                <Paper key={key} sx={{ p: 2.5 }}>
                  <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>
                    {targetType === "TENANT_RISK" ? "Tenant payment risk" : targetType === "EXPENSE_ANOMALY" ? "Expense anomaly flags" : "Maintenance triage"}
                  </Typography>
                  <Stack spacing={1}>
                    {(summary[key] || []).slice(0, 5).map(item => {
                      const id = targetType === "TENANT_RISK" ? item.tenantId : item._id;
                      return (
                        <Stack key={id} direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                          <Box sx={{ flex: 1 }}>
                            <Typography fontWeight={700}>{item.name || item.property?.name || item.aiCategory || "Review item"}</Typography>
                            <Typography variant="body2" color="text.secondary">{item.description || item.explanations?.join(" · ") || item.property || ""}</Typography>
                          </Box>
                          <Button size="small" disabled={Boolean(saving)} onClick={() => saveFeedback(targetType, item, "VALID_FLAG")}>Valid flag</Button>
                          <Button size="small" color="inherit" disabled={Boolean(saving)} onClick={() => saveFeedback(targetType, item, "DISMISS")}>Dismiss</Button>
                          {targetType === "EXPENSE_ANOMALY" && (
                            <Button size="small" variant="contained" disabled={Boolean(saving)} onClick={() => approveExpense(item)}>
                              {saving === `expense-${item._id}` ? "Approving…" : "Approve expense"}
                            </Button>
                          )}
                        </Stack>
                      );
                    })}
                    {!(summary[key] || []).length && <Typography color="text.secondary">No items to review.</Typography>}
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </>
      )}

      <Dialog open={expenseOpen} onClose={() => !saving && setExpenseOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={createExpense}>
          <DialogTitle>Record a property expense</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <FormControl fullWidth required>
                <InputLabel id="landlord-expense-property-label">Property</InputLabel>
                <Select labelId="landlord-expense-property-label" label="Property" value={expenseForm.property} onChange={event => setExpenseForm(current => ({ ...current, property: event.target.value }))}>
                  {properties.map(property => <MenuItem key={property._id} value={property._id}>{property.name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel id="landlord-expense-type-label">Expense type</InputLabel>
                <Select labelId="landlord-expense-type-label" label="Expense type" value={expenseForm.type} onChange={event => setExpenseForm(current => ({ ...current, type: event.target.value }))}>
                  {["Repair", "Upgrade", "Utility", "Other"].map(type => <MenuItem key={type} value={type}>{type}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField label="Description" required value={expenseForm.description} onChange={event => setExpenseForm(current => ({ ...current, description: event.target.value }))} />
              <TextField label="Amount (KES)" type="number" inputProps={{ min: 1 }} required value={expenseForm.amount} onChange={event => setExpenseForm(current => ({ ...current, amount: event.target.value }))} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setExpenseOpen(false)} disabled={Boolean(saving)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={Boolean(saving) || !properties.length}>{saving === "expense" ? "Saving…" : "Save expense"}</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
