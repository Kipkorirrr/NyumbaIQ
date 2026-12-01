import React, { useState } from "react";
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Alert
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate } from "react-router-dom";
import api from "../api";

export default function VacateNotice() {
  const [message, setMessage] = useState("");
  const [content, setContent] = useState("");
  const [moveOutDate, setMoveOutDate] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const handleSend = async () => {
    if (!content.trim()) {
      setError("Please enter a notice message.");
      return;
    }
    setError("");

    try {
      await api.post("/tenants/vacate-notice", {
        content,
        moveOutDate
      });
      setSuccess(true);
      setMessage("Vacate notice sent to landlord and caretaker.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send notice.");
    }
  };

  return (
    <Box sx={{ maxWidth: 700, mx: "auto", mt: 5, mb: 5 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/tenant")}
        sx={{ mb: 2, color: "text.primary" }}
      >
        Back to Dashboard
      </Button>

      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h5" gutterBottom>
          Submit Vacate Notice
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

        <TextField
          label="Move-Out Date"
          type="date"
          fullWidth
          value={moveOutDate}
          onChange={(e) => setMoveOutDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ mb: 3 }}
        />

        <TextField
          label="Your Message"
          placeholder="I will be vacating the unit on …"
          multiline
          rows={4}
          fullWidth
          value={content}
          onChange={(e) => setContent(e.target.value)}
          sx={{ mb: 3 }}
        />

        <Button
          variant="contained"
          color="primary"
          onClick={handleSend}
          disabled={success}
        >
          {success ? "Notice Sent" : "Send Notice"}
        </Button>
      </Paper>
    </Box>
  );
}