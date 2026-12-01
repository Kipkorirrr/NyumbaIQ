import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography
} from "@mui/material";

const categories = [
  { value: "RENT", label: "Rent" },
  { value: "DEPOSIT", label: "Deposit" },
  { value: "WATER", label: "Water" },
  { value: "ELECTRICITY", label: "Electricity" },
  { value: "GARBAGE", label: "Garbage" },
  { value: "OTHER", label: "Other" }
];
const currentMonth = () => new Date().toISOString().slice(0, 7);
const emptyRentItem = amount => ({ category: "RENT", description: "Rent", amount });

export default function PaymentForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const [form, setForm] = useState({
    items: [emptyRentItem("")],
    billingMonth: currentMonth(),
    phone: ""
  });
  const [paymentMethod, setPaymentMethod] = useState("mpesa");
  const [proofReference, setProofReference] = useState("");
  const [loading, setLoading] = useState(true);
  const [waitingStk, setWaitingStk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role === "tenant" && !id) {
      api
        .get("/tenants/me")
        .then((res) => {
          const data = res.data;
          setForm({
            items: [emptyRentItem(data.rentAmount?.toString() || "")],
            billingMonth: currentMonth(),
            phone: data.phone || ""
          });
        })
        .catch(() => setError("Tenant profile not found"))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    if (id) {
      api
        .get(`/payments/${id}`)
        .then((res) => {
          const payment = res.data;
          setForm({
            items: payment.items?.length
              ? payment.items
              : [emptyRentItem(payment.amount?.toString() || "")],
            billingMonth: payment.billingMonth || payment.month || currentMonth(),
            phone: payment.phone || ""
          });
        })
        .catch(() => setError("Failed to load payment"))
        .finally(() => setLoading(false));
    }
  }, [id]);

  const updateItem = (index, key, value) => {
    setForm(current => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (key === "category") {
          const oldLabel = categories.find(category => category.value === item.category)?.label;
          const newLabel = categories.find(category => category.value === value)?.label;
          return {
            ...item,
            category: value,
            description: !item.description || item.description === oldLabel ? newLabel : item.description
          };
        }
        return { ...item, [key]: value };
      })
    }));
  };

  const addItem = () => setForm(current => ({
    ...current,
    items: [...current.items, { category: "OTHER", description: "", amount: "" }]
  }));

  const removeItem = index => setForm(current => ({
    ...current,
    items: current.items.filter((_item, itemIndex) => itemIndex !== index)
  }));

  const totalAmount = form.items.reduce((total, item) => {
    const amount = Number(item.amount);
    return total + (Number.isFinite(amount) && amount > 0 ? amount : 0);
  }, 0);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.billingMonth) {
      setError("Billing month is required");
      return;
    }
    if (form.items.some(item => !item.description.trim() || !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0)) {
      setError("Enter a description and valid amount for every payment item");
      return;
    }
    if (paymentMethod === "mpesa" && !form.phone) {
      setError("Phone number is required for M-Pesa STK Push");
      return;
    }
    if (paymentMethod === "manual" && !proofReference.trim()) {
      setError("Enter the payment proof reference");
      return;
    }

    try {
      if (id) {
        await api.put(`/payments/${id}`, form);
        navigate("/receipts");
      } else {
        setWaitingStk(true);
        const payload = {
          billingMonth: form.billingMonth,
          items: form.items.map(item => ({
            ...item,
            amount: Number(item.amount)
          }))
        };
        const res = paymentMethod === "manual"
          ? await api.post("/payments", { ...payload, paymentMethod, proofReference })
          : await api.post("/payments", { ...payload, phone: form.phone });
        setWaitingStk(false);
        navigate("/payment-success", { state: { paymentId: res.data.paymentId } });
      }
    } catch (err) {
      setWaitingStk(false);
      setError(err.response?.data?.error || "Payment failed. Try again.");
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 650, mx: "auto", mt: 4 }}>
      <Paper sx={{ p: { xs: 2.5, sm: 4 } }}>
        <Typography variant="h5" gutterBottom>
          {id ? "Edit Payment" : "Make a Payment"}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit}>
          <TextField
            label="Billing month"
            name="billingMonth"
            type="month"
            value={form.billingMonth}
            onChange={event => setForm(current => ({ ...current, billingMonth: event.target.value }))}
            fullWidth
            required
            InputLabelProps={{ shrink: true }}
            sx={{ mb: 2 }}
          />

          <Stack spacing={2} sx={{ mb: 2 }}>
            {form.items.map((item, index) => (
              <Paper key={`${index}-${item.category}`} variant="outlined" sx={{ p: 2 }}>
                <Stack spacing={1.5}>
                  <TextField
                    select
                    label="Category"
                    value={item.category}
                    onChange={event => updateItem(index, "category", event.target.value)}
                    fullWidth
                  >
                    {categories.map(category => (
                      <MenuItem key={category.value} value={category.value}>{category.label}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Description"
                    value={item.description}
                    onChange={event => updateItem(index, "description", event.target.value)}
                    fullWidth
                    required
                  />
                  <TextField
                    label="Amount (KES)"
                    type="number"
                    inputProps={{ min: 0.01, step: "0.01" }}
                    value={item.amount}
                    onChange={event => updateItem(index, "amount", event.target.value)}
                    fullWidth
                    required
                  />
                  {form.items.length > 1 && (
                    <Button color="error" onClick={() => removeItem(index)} sx={{ alignSelf: "flex-start" }}>
                      Remove item
                    </Button>
                  )}
                </Stack>
              </Paper>
            ))}
          </Stack>

          <Button onClick={addItem} sx={{ mb: 2 }}>Add payment item</Button>
          <Typography variant="h6" fontWeight={750} sx={{ mb: 2 }}>
            Combined total: KES {totalAmount.toLocaleString()}
          </Typography>

          <TextField
            select
            label="Payment method"
            value={paymentMethod}
            onChange={event => setPaymentMethod(event.target.value)}
            fullWidth
            sx={{ mb: 2 }}
          >
            <MenuItem value="mpesa">M-Pesa STK Push</MenuItem>
            <MenuItem value="manual">Submit manual proof</MenuItem>
          </TextField>

          {paymentMethod === "mpesa" ? (
            <TextField
              label="Phone Number"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={event => setForm(current => ({ ...current, phone: event.target.value }))}
              fullWidth
              required
              sx={{ mb: 3 }}
            />
          ) : (
            <TextField
              label="Payment proof reference"
              value={proofReference}
              onChange={event => setProofReference(event.target.value)}
              fullWidth
              required
              helperText="Enter the transaction code or reference shown on your proof of payment."
              sx={{ mb: 3 }}
            />
          )}

          <Button
            variant="contained"
            type="submit"
            fullWidth
            disabled={waitingStk || !totalAmount}
          >
            {waitingStk
              ? "Submitting payment..."
              : id
                ? "Update Payment"
                : paymentMethod === "manual" ? "Submit proof" : "Pay Now"}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
