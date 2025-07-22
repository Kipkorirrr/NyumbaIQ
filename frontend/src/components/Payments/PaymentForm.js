import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  Box,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Button,
  Alert,
  CircularProgress,
} from "@mui/material";

export default function PaymentForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    billType: "rent",
    amount: "",
    month: new Date().toISOString().slice(0, 7),
    phone: "",
  });

  const [loading, setLoading] = useState(true);
  const [waitingStk, setWaitingStk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role === "tenant" && !id) {
      api
        .get("/tenants/me")
        .then((res) => {
          const data = res.data;
          setProfile(data);
          setForm({
            billType: "rent",
            amount: data.rentAmount?.toString() || "",
            month: new Date().toISOString().slice(0, 7),
            phone: data.phone || "",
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
          const { billType, amount, month, phone } = res.data;
          setForm({ billType, amount: amount.toString(), month, phone });
        })
        .catch(() => setError("Failed to load payment"))
        .finally(() => setLoading(false));
    }
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "billType" && value === "rent" && profile) {
      setForm((f) => ({
        ...f,
        billType: "rent",
        amount: profile.rentAmount?.toString() || "",
      }));
    } else {
      setForm((f) => ({ ...f, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.phone) {
      setError("Phone number is required for M-Pesa STK Push");
      return;
    }

    try {
      if (id) {
        await api.put(`/payments/${id}`, form);
        navigate("/receipts");
      } else {
        setWaitingStk(true);
        const res = await api.post("/payments/stk", {
          billType: form.billType,
          month: form.month,
          amount: form.amount,
          phone: form.phone,
        });
        setWaitingStk(false);

        const paymentId = res.data.paymentId;

        // ✅ Simulate success and redirect
        navigate("/payment-success", { state: { paymentId } });

        // 🧪 Uncomment for real M-Pesa verification later:
        // const verified = await api.get(`/payments/${paymentId}/verify`);
        // if (verified.data.status === "completed") {
        //   navigate("/payment-success", { state: { paymentId } });
        // } else {
        //   setError("Payment not yet confirmed. Please wait...");
        // }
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
    <Box sx={{ maxWidth: 500, mx: "auto", mt: 4 }}>
      <Paper sx={{ p: 4 }}>
        <Typography variant="h5" gutterBottom>
          {id ? "Edit Payment" : "Make a Payment"}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <TextField
            select
            label="Bill Type"
            name="billType"
            value={form.billType}
            onChange={handleChange}
            fullWidth
            sx={{ mb: 2 }}
          >
            <MenuItem value="rent">Rent</MenuItem>
            <MenuItem value="water">Water Bill</MenuItem>
            <MenuItem value="maintenance">Maintenance</MenuItem>
            <MenuItem value="other">Other</MenuItem>
          </TextField>

          <TextField
            label="Amount (KES)"
            name="amount"
            type="number"
            value={form.amount}
            onChange={handleChange}
            fullWidth
            required
            sx={{ mb: 2 }}
          />

          <TextField
            label="Month"
            name="month"
            type="month"
            value={form.month}
            onChange={handleChange}
            fullWidth
            required
            sx={{ mb: 2 }}
          />

          <TextField
            label="Phone Number"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            fullWidth
            required
            sx={{ mb: 3 }}
          />

          <Button
            variant="contained"
            type="submit"
            fullWidth
            disabled={waitingStk}
          >
            {waitingStk
              ? "Waiting for STK Push..."
              : id
              ? "Update Payment"
              : "Pay Now"}
          </Button>
        </form>
      </Paper>
    </Box>
  );
}