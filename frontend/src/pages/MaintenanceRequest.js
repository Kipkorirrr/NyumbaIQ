import React from "react";
import { Box, Paper, Typography, Button } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate } from "react-router-dom";
import MaintenanceForm from "../components/Maintenance/MaintenanceForm";

export default function MaintenanceRequest() {
  const navigate = useNavigate();

  return (
    <Box sx={{ maxWidth: 600, mx: "auto", mt: 5, mb: 5 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/tenant")}
        sx={{ mb: 2, color: "text.primary" }}
      >
        Back to Dashboard
      </Button>

      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h5" gutterBottom>
          Submit Maintenance Request
        </Typography>
        <MaintenanceForm />
      </Paper>
    </Box>
  );
}