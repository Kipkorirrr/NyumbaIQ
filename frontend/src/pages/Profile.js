// src/pages/Profile.js
import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import {
  Box,
  Paper,
  Typography,
  Divider,
  Grid,
  Avatar,
  CircularProgress,
  Alert,
} from "@mui/material";

export default function Profile() {
  const { user, token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !token) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }
    api
      .get("/tenants/me")
      .then((res) => setProfile(res.data))
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false));
  }, [user, token]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ maxWidth: 600, mx: "auto", mt: 8 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  const firstName = profile.name.split(" ")[0];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "background.default",
        py: 4,
      }}
    >
      <Box sx={{ maxWidth: 800, mx: "auto", px: 2 }}>
        <Paper elevation={3} sx={{ p: 4, mb: 4 }}>
          {/* Header */}
          <Box display="flex" alignItems="center" mb={3}>
            <Avatar sx={{ bgcolor: "#1976d2", width: 64, height: 64, mr: 2 }}>
              {firstName[0]}
            </Avatar>
            <Typography variant="h5" component="h1">
              {profile.name}
            </Typography>
          </Box>

          {/* Contact Information */}
          <Typography variant="h6" gutterBottom>
            Contact Information
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Email:</strong> {profile.email}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Phone:</strong> {profile.phone}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>ID Number:</strong> {profile.idNumber}
              </Typography>
            </Grid>
          </Grid>

          {/* Lease Information */}
          <Typography variant="h6" gutterBottom>
            Lease Information
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Property:</strong> {profile.propertyName}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Unit:</strong> {profile.unitNumber} (
                {profile.unitType})
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Lease Period:</strong> {profile.leasePeriod} months
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Rent Amount:</strong> KES {profile.rentAmount}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography>
                <strong>Payment Status:</strong> {profile.paymentStatus}
              </Typography>
            </Grid>
          </Grid>
        </Paper>
      </Box>
    </Box>
  );
}