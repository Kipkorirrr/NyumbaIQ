import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardActionArea,
  styled,
  CircularProgress,
  Alert,
  Avatar,
  Badge,
} from "@mui/material";

import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PaymentOutlinedIcon from "@mui/icons-material/PaymentOutlined";
import BuildIcon from "@mui/icons-material/Build";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";

const PageWrapper = styled(Box)({
  minHeight: "100vh",
  backgroundColor: "#f4f6f8",
  paddingTop: 24,
  paddingBottom: 24,
});

const Container = styled(Box)({
  maxWidth: 1200,
  margin: "0 auto",
  display: "flex",
  flexDirection: "column",
  height: "100%",
  gap: 24,
});

const FeatureCard = styled(Card)(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  transition: "transform 0.3s, box-shadow 0.3s",
  "&:hover": {
    transform: "translateY(-4px)",
    boxShadow: theme.shadows[6],
  },
}));

const CardArea = styled(CardActionArea)({
  flexGrow: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
});

const IconWrapper = styled(Box)(({ bgcolor }) => ({
  marginBottom: 12,
  width: 56,
  height: 56,
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: bgcolor,
  color: "#fff",
}));

export default function TenantsDashboard() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !token) {
      setError("You must be logged in.");
      setLoading(false);
      return;
    }

    api
      .get("/tenants/me", {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => setProfile(res.data))
      .catch((err) => setError(err.response?.data?.message || err.message))
      .finally(() => setLoading(false));
  }, [user, token]);

  useEffect(() => {
    if (!token || !user?._id) return;

    api
      .get("/notices", {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => {
        const unread = res.data.filter((n) => !n.readBy?.includes(user._id));
        setUnreadCount(unread.length);
      })
      .catch(() => setUnreadCount(0));
  }, [token, user]);

  if (loading)
    return (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 8 }}>
        <CircularProgress />
      </Box>
    );

  if (error)
    return (
      <Box sx={{ maxWidth: 600, mx: "auto", mt: 8 }}>
        <Paper sx={{ p: 4 }}>
          <Typography color="error">{error}</Typography>
        </Paper>
      </Box>
    );

  const firstName = profile.name?.split(" ")[0] || "User";

  const features = [
    {
      label: "Receipts",
      icon: <ReceiptLongIcon fontSize="large" />,
      color: "#0288d1",
      onClick: () => navigate("/receipts"),
    },
    {
      label: "Make Payment",
      icon: <PaymentOutlinedIcon fontSize="large" />,
      color: "#ed6c02",
      onClick: () => navigate("/make-payment"),
    },
    {
      label: "Maintenance",
      icon: <BuildIcon fontSize="large" />,
      color: "#f57c00",
      onClick: () => navigate("/maintenance-request"),
    },
    {
      label: "Notices",
      icon: (
        <Badge badgeContent={unreadCount} color="error">
          <NotificationsActiveIcon fontSize="large" />
        </Badge>
      ),
      color: "#0288d1",
      onClick: () => navigate("/notices"),
    },
    {
      label: "Vacate Notice",
      icon: <ExitToAppIcon fontSize="large" />,
      color: "#6d1b7b",
      onClick: () => navigate("/vacate-notice"),
    },
    {
      label: "My Profile",
      icon: <AccountCircleIcon fontSize="large" />,
      color: "#455a64",
      onClick: () => navigate("/profile"),
    },
  ];

  return (
    <PageWrapper>
      <Container>
        <Box textAlign="center">
          <Avatar sx={{ bgcolor: "#1976d2", width: 72, height: 72, mb: 1 }}>
            {firstName[0]}
          </Avatar>
          <Typography variant="h4" color="primary" sx={{ fontWeight: 700 }}>
            Welcome, {firstName}
          </Typography>
        </Box>

        <Alert severity="info" sx={{ fontSize: "1rem" }}>
          <strong>Property:</strong> {profile.propertyName} &nbsp;|&nbsp;
          <strong>Unit:</strong> {profile.unitNumber} ({profile.unitType})
        </Alert>

        <Paper elevation={3} sx={{ p: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <Typography variant="subtitle2" gutterBottom>
                Lease Period
              </Typography>
              <Typography variant="body1">
                {profile.leasePeriod || "-"} months
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="subtitle2" gutterBottom>
                Monthly Rent
              </Typography>
              <Typography variant="body1">
                KES {profile.rentAmount || "-"}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="subtitle2" gutterBottom>
                Payment Status
              </Typography>
              <Typography variant="body1">
                {profile.paymentStatus || "Unknown"}
              </Typography>
            </Grid>
          </Grid>
        </Paper>

        <Box sx={{ flexGrow: 1 }}>
          <Grid container spacing={4}>
            {features.map((feat) => (
              <Grid
                item
                xs={12}
                sm={6}
                md={4}
                key={feat.label}
                sx={{ display: "flex" }}
              >
                <FeatureCard>
                  <CardArea onClick={feat.onClick}>
                    <IconWrapper bgcolor={feat.color}>{feat.icon}</IconWrapper>
                    <Typography variant="h6" align="center">
                      {feat.label}
                    </Typography>
                  </CardArea>
                </FeatureCard>
              </Grid>
            ))}
          </Grid>
        </Box>
      </Container>
    </PageWrapper>
  );
}