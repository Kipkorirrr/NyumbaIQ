import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  Card,
  CardActionArea,
  styled,
  CircularProgress,
  Alert,
  Avatar,
  Badge,
  Chip,
  Stack,
} from "@mui/material";

import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PaymentOutlinedIcon from "@mui/icons-material/PaymentOutlined";
import BuildIcon from "@mui/icons-material/Build";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import DashboardMetricCard from "../components/DashboardMetricCard";
import { formatLeasePeriod, hasCompletedRentPaymentForMonth } from "../utils/dashboardMetrics";

const PageWrapper = styled(Box)(({ theme }) => ({
  width: "100%",
  maxWidth: 1440,
  margin: "0 auto",
  boxSizing: "border-box",
  minHeight: "calc(100vh - 24px)",
  backgroundColor: theme.palette.background.default,
  paddingTop: 32,
  paddingBottom: 40,
  paddingLeft: 16,
  paddingRight: 16,
}));

const Container = styled(Box)({
  width: "100%",
  maxWidth: 1440,
  minWidth: 0,
  margin: "0 auto",
  boxSizing: "border-box",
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
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 24,
}));

const CardArea = styled(CardActionArea)({
  flexGrow: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
});

const IconWrapper = styled(Box)(({ theme, bgcolor }) => ({
  marginBottom: 12,
  width: 56,
  height: 56,
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: bgcolor,
  color: theme.palette.getContrastText(bgcolor),
}));

export default function TenantsDashboard() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [notices, setNotices] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [receiptError, setReceiptError] = useState("");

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
        const receivedNotices = Array.isArray(res.data) ? res.data : [];
        setNotices(receivedNotices);
        const unread = receivedNotices.filter((n) => !n.readBy?.includes(user._id));
        setUnreadCount(unread.length);
      })
      .catch(() => {
        setNotices([]);
        setUnreadCount(0);
      });
  }, [token, user]);

  useEffect(() => {
    if (!user || !token) return undefined;
    let active = true;

    api.get("/receipts", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (active) setReceipts(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) setReceiptError(err.response?.data?.error || "Could not verify this month's payment status.");
      });

    return () => { active = false; };
  }, [user, token]);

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
  const currentMonth = new Date().toISOString().slice(0, 7);
  const paymentStatus = hasCompletedRentPaymentForMonth(receipts, currentMonth)
    ? "Paid"
    : profile.paymentStatus || "Pending";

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
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
          <Box sx={{ textAlign: "left" }}>
            <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: ".12em" }}>NYUMBAIQ RESIDENT PORTAL</Typography>
            <Typography variant="h4" color="text.primary" sx={{ fontWeight: 850, letterSpacing: "-.04em" }}>
              Welcome, {firstName}
            </Typography>
          </Box>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Button variant="contained" startIcon={<PaymentOutlinedIcon />} onClick={() => navigate("/make-payment")}>Make a payment</Button>
            <Avatar sx={{ bgcolor: "primary.main", color: "primary.contrastText", width: 56, height: 56 }}>
              {firstName[0]}
            </Avatar>
          </Stack>
        </Box>

        <Alert severity="info" sx={{ fontSize: "1rem" }}>
          <strong>Property:</strong> {profile.propertyName} &nbsp;|&nbsp;
          <strong>Unit:</strong> {profile.unitNumber} ({profile.unitType})
        </Alert>
        {receiptError && <Alert severity="warning">{receiptError}</Alert>}

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 2.5 }}>
          <DashboardMetricCard icon={<CalendarMonthOutlinedIcon />} label="Lease period" value={formatLeasePeriod(profile.leasePeriod)} />
          <DashboardMetricCard icon={<PaymentOutlinedIcon />} label="Monthly rent" value={profile.rentAmount == null ? "—" : `KES ${Number(profile.rentAmount).toLocaleString()}`} />
          <DashboardMetricCard
            icon={<ReceiptLongIcon />}
            label="Payment status"
            value={<Chip size="small" label={paymentStatus} color={paymentStatus.toLowerCase() === "paid" ? "success" : paymentStatus.toLowerCase() === "pending" ? "warning" : "default"} />}
          />
          <DashboardMetricCard icon={<NotificationsActiveIcon />} label="Unread notices" value={unreadCount} />
        </Box>

        <Box sx={{ flexGrow: 1 }}>
          <Grid container spacing={4}>
            {features.map((feat) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }}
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
        <Paper sx={{ p: 2.5, border: 1, borderColor: "divider", borderRadius: 3 }}>
          <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>Property notices</Typography>
          <Stack spacing={1}>
            {notices.slice(0, 10).map(notice => (
              <Box key={notice._id} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: .5 }}>
                  <Typography fontWeight={750}>{notice.senderName || "Property staff"}</Typography>
                  <Chip size="small" label={notice.senderRole || "Staff"} />
                </Stack>
                <Typography variant="body2">{notice.content}</Typography>
              </Box>
            ))}
            {!notices.length && <Typography color="text.secondary">No notices yet.</Typography>}
          </Stack>
        </Paper>
      </Container>
    </PageWrapper>
  );
}