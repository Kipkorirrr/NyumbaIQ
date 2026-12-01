import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api";
import {
  Button,
  Typography,
  CircularProgress,
  Box,
  Paper,
  Divider
} from "@mui/material";

export default function PaymentSuccess() {
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const paymentId = location.state?.paymentId;

  useEffect(() => {
    if (!paymentId) return;
    api.get(`/payments/receipt/${paymentId}`)
      .then(res => setReceipt(res.data))
      .finally(() => setLoading(false));
  }, [paymentId]);

  const handleDownload = async () => {
    try {
      const token = localStorage.getItem("nyumbaiq-auth-token");
      const response = await api.get(`/receipts/${paymentId}/pdf`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/pdf"
        },
        responseType: "blob"
      });

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Receipt-${paymentId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Error downloading PDF:", err);
    }
  };

  const formatDate = (ts) => {
    const date = new Date(ts);
    return isNaN(date) ? "--" : date.toLocaleDateString();
  };

  const formatTime = (ts) => {
    const date = new Date(ts);
    return isNaN(date) ? "--" : date.toLocaleTimeString();
  };

  if (!paymentId) {
    return (
      <Box sx={{ mt: 6, textAlign: "center" }}>
        <Typography variant="h6">No payment found.</Typography>
        <Button variant="outlined" color="primary" onClick={() => navigate("/tenant")}>
          Back to Dashboard
        </Button>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box sx={{ mt: 6, display: "flex", justifyContent: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 700, mx: "auto", mt: 6 }}>
      <Paper elevation={3} sx={{ p: 4, borderRadius: 2 }}>
        <Typography variant="h5" gutterBottom color={receipt.status === "completed" ? "success.main" : "text.primary"}>
          {receipt.status === "completed"
            ? "Payment Successful"
            : receipt.paymentMethod === "manual" ? "Payment Proof Submitted" : "Payment Processing"}
        </Typography>
        <Typography variant="subtitle1" gutterBottom>
          {receipt.status === "completed"
            ? `Thank you for your payment, ${receipt.name}.`
            : receipt.paymentMethod === "manual"
              ? `Your payment proof has been submitted for review, ${receipt.name}.`
              : `Your payment is awaiting confirmation, ${receipt.name}.`}
        </Typography>

        <Divider sx={{ my: 2 }} />

        <Typography variant="body2"><strong>Receipt No:</strong> {receipt.receiptId}</Typography>
        <Typography variant="body2"><strong>Date of Payment:</strong> {formatDate(receipt.timestamp)}</Typography>
        <Typography variant="body2"><strong>Time of Payment:</strong> {formatTime(receipt.timestamp)}</Typography>
        <Typography variant="body2"><strong>Month Billed:</strong> {receipt.month}</Typography>
        <Typography variant="body2"><strong>Total Amount:</strong> KES {receipt.totalAmount || receipt.amount}</Typography>
        {receipt.items?.map((item, index) => (
          <Typography variant="body2" key={`${item.category}-${index}`}>
            {item.description}: KES {Number(item.amount).toLocaleString()}
          </Typography>
        ))}
        <Typography variant="body2"><strong>Property:</strong> {receipt.property}</Typography>
        <Typography variant="body2"><strong>Unit:</strong> {receipt.unit}</Typography>
        <Typography variant="body2"><strong>Status:</strong> {receipt.status}</Typography>

        <Divider sx={{ my: 2 }} />

        <Box sx={{ display: "flex", gap: 2 }}>
          {receipt.status === "completed" && (
            <Button variant="contained" color="success" onClick={handleDownload}>
              Download PDF Receipt
            </Button>
          )}
          <Button variant="outlined" onClick={() => navigate("/tenant")}>
            Back to Dashboard
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}