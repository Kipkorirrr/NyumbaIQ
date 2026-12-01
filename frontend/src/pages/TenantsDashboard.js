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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  styled,
  Tab,
  Tabs,
  CircularProgress,
  Alert,
  Avatar,
  Badge,
  Chip,
  Stack,
  TextField,
} from "@mui/material";

import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PaymentOutlinedIcon from "@mui/icons-material/PaymentOutlined";
import BuildIcon from "@mui/icons-material/Build";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import DashboardMetricCard from "../components/DashboardMetricCard";
import ReceiptModal from "../components/ReceiptModal";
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
  const [payments, setPayments] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState({});
  const [paymentOrganizationName, setPaymentOrganizationName] = useState("");
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentTab, setPaymentTab] = useState(0);
  const [billingMonth, setBillingMonth] = useState(new Date().toISOString().slice(0, 7));
  const [paymentItems, setPaymentItems] = useState([{ category: "RENT", description: "Rent", amount: "" }]);
  const [paymentPhone, setPaymentPhone] = useState("");
  const [rawSmsText, setRawSmsText] = useState("");
  const [proofImage, setProofImage] = useState(null);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [receiptPayment, setReceiptPayment] = useState(null);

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

  useEffect(() => {
    if (!user || !token) return undefined;
    let active = true;
    Promise.allSettled([
      api.get("/payments/config"),
      api.get("/payments?month=ALL")
    ]).then(results => {
      if (!active) return;
      if (results[0].status === "fulfilled") {
        setPaymentConfig(results[0].value.data.paymentConfig || {});
        setPaymentOrganizationName(results[0].value.data.organizationName || "");
      }
      if (results[1].status === "fulfilled") setPayments(Array.isArray(results[1].value.data) ? results[1].value.data : []);
      if (results.some(result => result.status === "rejected")) {
        setPaymentError("Some payment details could not be loaded.");
      }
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
  const paymentTotal = paymentItems.reduce((total, item) => total + Number(item.amount || 0), 0);

  const openPaymentDialog = () => {
    setPaymentError("");
    setPaymentItems([{ category: "RENT", description: "Rent", amount: String(profile.rentAmount || "") }]);
    setPaymentPhone(profile.phone || user?.phone || "");
    setPaymentDialogOpen(true);
  };

  const updatePaymentItem = (index, key, value) => {
    setPaymentItems(current => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item
    ));
  };

  const refreshPayments = async () => {
    const response = await api.get("/payments?month=ALL");
    setPayments(Array.isArray(response.data) ? response.data : []);
  };

  const submitTenantPayment = async () => {
    setPaymentSubmitting(true);
    setPaymentError("");
    setPaymentSuccess("");
    const items = paymentItems.map(item => ({ ...item, amount: Number(item.amount) }));
    try {
      if (paymentTab === 0) {
        await api.post("/payments/stk", { billingMonth, phone: paymentPhone, items });
        setPaymentSuccess("M-Pesa payment request submitted.");
      } else {
        const proof = new FormData();
        proof.append("billingMonth", billingMonth);
        proof.append("items", JSON.stringify(items));
        proof.append("rawSmsText", rawSmsText);
        if (proofImage) proof.append("proofImage", proofImage);
        await api.post("/payments/manual-proof", proof);
        setPaymentSuccess("Payment proof submitted for landlord approval.");
      }
      setPaymentDialogOpen(false);
      setRawSmsText("");
      setProofImage(null);
      try {
        await refreshPayments();
      } catch (error) {
        setPaymentError(error.response?.data?.error || "Payment was submitted, but the history could not be refreshed.");
      }
    } catch (error) {
      setPaymentError(error.response?.data?.error || "Could not submit payment.");
    } finally {
      setPaymentSubmitting(false);
    }
  };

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
      onClick: openPaymentDialog,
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
            <Button variant="contained" startIcon={<PaymentOutlinedIcon />} onClick={openPaymentDialog}>Make a payment</Button>
            <Avatar sx={{ bgcolor: "primary.main", color: "primary.contrastText", width: 56, height: 56 }}>
              {firstName[0]}
            </Avatar>
          </Stack>
        </Box>

        <Alert severity="info" sx={{ fontSize: "1rem" }}>
          <strong>Property:</strong> {profile.propertyName} &nbsp;|&nbsp;
          <strong>Unit:</strong> {profile.unitNumber} ({profile.unitType})
        </Alert>
        {(paymentConfig.accountName || paymentConfig.accountNumber) && (
          <Alert severity="success">
            <strong>Landlord payment details:</strong> {paymentConfig.accountName || profile.propertyName} · {paymentConfig.channel?.replace(/_/g, " ") || "M-Pesa"} · Account {paymentConfig.accountNumber || "—"}
            {paymentConfig.kraPin && <> · KRA PIN {paymentConfig.kraPin}</>}
          </Alert>
        )}
        {receiptError && <Alert severity="warning">{receiptError}</Alert>}
        {paymentSuccess && <Alert severity="success" onClose={() => setPaymentSuccess("")}>{paymentSuccess}</Alert>}
        {paymentError && <Alert severity="warning" onClose={() => setPaymentError("")}>{paymentError}</Alert>}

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
          <Typography variant="h6" fontWeight={800} sx={{ mb: 1.5 }}>Recent payments</Typography>
          <Stack spacing={1}>
            {payments.slice(0, 5).map(payment => (
              <Stack key={payment._id} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={1} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Box>
                  <Typography fontWeight={750}>{payment.month} · KES {Number(payment.totalAmount || payment.amount || 0).toLocaleString()}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {payment.mpesaReceiptNumber || payment.status || "Pending"}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip size="small" label={payment.status || "Pending"} color={["completed", "COMPLETED"].includes(payment.status) ? "success" : "warning"} />
                  {["completed", "COMPLETED"].includes(payment.status) && (
                    <Button size="small" onClick={() => setReceiptPayment(payment)}>View Receipt</Button>
                  )}
                </Stack>
              </Stack>
            ))}
            {!payments.length && <Typography color="text.secondary">No payments recorded yet.</Typography>}
          </Stack>
        </Paper>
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
      <Dialog open={paymentDialogOpen} onClose={() => !paymentSubmitting && setPaymentDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Make a payment</DialogTitle>
        <Tabs value={paymentTab} onChange={(_event, value) => { setPaymentTab(value); setPaymentError(""); }} sx={{ px: 2 }}>
          <Tab label="M-Pesa STK Push" />
          <Tab label="Submit M-Pesa SMS / Proof" />
        </Tabs>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {paymentError && <Alert severity="error">{paymentError}</Alert>}
            {(paymentConfig.accountName || paymentConfig.accountNumber) && (
              <Alert severity="info">
                Pay to {paymentConfig.accountName || "landlord"} · {paymentConfig.channel?.replace(/_/g, " ") || "M-Pesa"} · Account {paymentConfig.accountNumber || "—"}
                {paymentConfig.kraPin && ` · KRA PIN ${paymentConfig.kraPin}`}
              </Alert>
            )}
            <TextField
              label="Billing month"
              type="month"
              required
              value={billingMonth}
              onChange={event => setBillingMonth(event.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ maxWidth: 250 }}
            />
            {paymentTab === 0 && (
              <TextField
                label="M-Pesa phone number"
                type="tel"
                required
                value={paymentPhone}
                onChange={event => setPaymentPhone(event.target.value)}
              />
            )}
            <Typography fontWeight={800}>Payment items</Typography>
            {paymentItems.map((item, index) => (
              <Stack key={index} direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }}>
                <TextField
                  select
                  label="Category"
                  value={item.category}
                  onChange={event => updatePaymentItem(index, "category", event.target.value)}
                  sx={{ flex: 1 }}
                >
                  {["RENT", "DEPOSIT", "WATER", "ELECTRICITY", "GARBAGE", "OTHER"].map(category => (
                    <MenuItem key={category} value={category}>{category}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Description"
                  required
                  value={item.description}
                  onChange={event => updatePaymentItem(index, "description", event.target.value)}
                  sx={{ flex: 2 }}
                />
                <TextField
                  label="Amount (KES)"
                  type="number"
                  required
                  inputProps={{ min: 0.01, step: "0.01" }}
                  value={item.amount}
                  onChange={event => updatePaymentItem(index, "amount", event.target.value)}
                  sx={{ flex: 1 }}
                />
                {paymentItems.length > 1 && <Button color="error" onClick={() => setPaymentItems(current => current.filter((_entry, itemIndex) => itemIndex !== index))}>Remove</Button>}
              </Stack>
            ))}
            <Button
              variant="outlined"
              sx={{ alignSelf: "flex-start" }}
              onClick={() => setPaymentItems(current => [...current, { category: "OTHER", description: "", amount: "" }])}
            >
              Add line item
            </Button>
            <Typography variant="h6" fontWeight={850}>Combined total: KES {paymentTotal.toLocaleString()}</Typography>
            {paymentTab === 1 && (
              <>
                <TextField
                  label="Paste Safaricom M-Pesa confirmation SMS"
                  multiline
                  minRows={3}
                  value={rawSmsText}
                  onChange={event => setRawSmsText(event.target.value)}
                />
                <Button component="label" variant="outlined" sx={{ alignSelf: "flex-start" }}>
                  {proofImage ? proofImage.name : "Attach proof image (optional)"}
                  <input hidden type="file" accept="image/*" onChange={event => setProofImage(event.target.files?.[0] || null)} />
                </Button>
                <Typography variant="caption" color="text.secondary">
                  We’ll extract the receipt code from the SMS and send the proof to your landlord for approval.
                </Typography>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setPaymentDialogOpen(false)} disabled={paymentSubmitting}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              paymentSubmitting ||
              !billingMonth ||
              paymentTotal <= 0 ||
              paymentItems.some(item => !item.description.trim() || Number(item.amount) <= 0) ||
              (paymentTab === 0 && !paymentPhone.trim()) ||
              (paymentTab === 1 && !rawSmsText.trim() && !proofImage)
            }
            onClick={submitTenantPayment}
          >
            {paymentSubmitting ? "Submitting…" : paymentTab === 0 ? "Request payment" : "Submit proof"}
          </Button>
        </DialogActions>
      </Dialog>
      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        paymentConfig={paymentConfig}
        organizationName={paymentOrganizationName || profile.propertyName}
      />
    </PageWrapper>
  );
}