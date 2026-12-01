import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  CircularProgress,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Button,
  TextField,
  MenuItem,
  Stack,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import api from "../api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Receipts() {
  const [receipts, setReceipts] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState("All");
  const { token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/receipts", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        setReceipts(res.data);
        setFiltered(res.data);
      })
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (monthFilter === "All") {
      setFiltered(receipts);
    } else {
      setFiltered(receipts.filter((r) => r.month === monthFilter));
    }
  }, [monthFilter, receipts]);

  const months = ["All", ...Array.from(new Set(receipts.map((r) => r.month)))];

  const downloadReceipt = async (id) => {
    try {
      const res = await api.get(`/receipts/${id}/pdf`, {
        responseType: "blob",
        headers: { Authorization: `Bearer ${token}` },
      });

      const blob = new Blob([res.data], { type: "application/pdf" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `receipt-${id}.pdf`;
      link.click();
    } catch (err) {
      console.error("Download failed", err);
    }
  };

  if (loading) {
    return (
      <Box sx={{ textAlign: "center", mt: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!receipts.length) {
    return (
      <Typography variant="body1" sx={{ mt: 6, textAlign: "center" }}>
        No receipts found.
      </Typography>
    );
  }

  return (
    <Box sx={{ maxWidth: 1100, mx: "auto", mt: 4 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/tenant")}
        sx={{ mb: 2, color: "text.primary" }}
      >
        Back to Dashboard
      </Button>

      <Typography variant="h5" gutterBottom sx={{ fontWeight: 700, color: "primary.main" }}>
        My Receipts
      </Typography>

      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField
          select
          label="Filter by Month"
          size="small"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          color="primary"
        >
          {months.map((m) => (
            <MenuItem key={m} value={m}>
              {m}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Paper elevation={3} sx={{ p: 2, bgcolor: "background.paper" }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "action.hover" }}>
              <TableCell><strong>Payment Date</strong></TableCell>
              <TableCell><strong>Month</strong></TableCell>
              <TableCell><strong>Amount</strong></TableCell>
              <TableCell><strong>Status</strong></TableCell>
              <TableCell><strong>Receipt</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((r) => (
              <TableRow key={r._id}>
                <TableCell>{new Date(r.createdAt).toLocaleString()}</TableCell>
                <TableCell>{r.month}</TableCell>
                <TableCell>KES {r.amount}</TableCell>
                <TableCell>{r.status}</TableCell>
                <TableCell>
                  <Button
                    variant="contained"
                    size="small"
                    color="info"
                    onClick={() => downloadReceipt(r._id)}
                  >
                    Download
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}