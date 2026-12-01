import React, { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Divider,
  Button,
  Card,
  CardContent,
  CardActions,
  Grid,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TextField,
  Alert,
  Stack,
  Avatar
} from "@mui/material";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import ApartmentIcon from "@mui/icons-material/Apartment";
import GroupsIcon from "@mui/icons-material/Groups";
import PaidIcon from "@mui/icons-material/Paid";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";

const months = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const getMonthString = (monthIdx) => {
  const now = new Date();
  return `${now.getFullYear()}-${String(monthIdx + 1).padStart(2, "0")}`;
};

const DashboardStatCard = ({ icon, label, value, color }) => (
  <Paper
    elevation={3}
    sx={{
      p: 3,
      borderRadius: 3,
      display: "flex",
      alignItems: "center",
      gap: 2
    }}
  >
    <Avatar sx={{ bgcolor: color }}>{icon}</Avatar>
    <Box>
      <Typography variant="subtitle2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h5" fontWeight={700}>
        {value}
      </Typography>
    </Box>
  </Paper>
);

export default function AdminDashboard() {
  const { user } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [tenants, setTenants] = useState([]);
  const [propertyCount, setPropertyCount] = useState(0);
  const [tenantCount, setTenantCount] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [notice, setNotice] = useState("");
  const [noticeMsg, setNoticeMsg] = useState("");

  const canViewTenantPayments = ["admin", "caretaker", "ORG_OWNER", "CARETAKER"].includes(user?.role);

  useEffect(() => {
    if (!canViewTenantPayments) return;
    const monthStr = getMonthString(selectedMonth);

    api
      .get(`/admin/tenants/payments?month=${monthStr}`)
      .then((res) => setTenants(res.data.tenants || res.data))
      .catch(() => setTenants([]));

    api
      .get(`/admin/dashboard-stats?month=${monthStr}`)
      .then((res) => {
        setPropertyCount(res.data.totalProperties || 0);
        setTenantCount(res.data.totalTenants || 0);
        setTotalIncome(res.data.totalAmountCollected || 0);
      })
      .catch(() => {
        setPropertyCount(0);
        setTenantCount(0);
        setTotalIncome(0);
      });
  }, [selectedMonth, canViewTenantPayments]);

  const handleSendNotice = async () => {
    if (!notice.trim()) {
      setNoticeMsg("Notice cannot be empty");
      return;
    }
    try {
      await api.post("/admin/notices", { content: notice });
      setNoticeMsg("Notice sent successfully!");
      setNotice("");
    } catch {
      setNoticeMsg("Error sending notice");
    }
    setTimeout(() => setNoticeMsg(""), 2500);
  };

  return (
    <Box sx={{ maxWidth: 1400, mx: "auto", mt: 5, p: { xs: 2, sm: 3 } }}>
      <Paper
        elevation={4}
        sx={{
          p: { xs: 2, sm: 4 },
          borderRadius: 4,
          backgroundColor: "background.paper"
        }}
      >
        {/* Header */}
        <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
          <Avatar
            sx={{
              bgcolor: "#1976d2",
              width: 56,
              height: 56,
              fontSize: 28
            }}
          >
            {user?.name ? user.name[0].toUpperCase() : "A"}
          </Avatar>
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Welcome{user?.name ? `, ${user.name}` : ""}!
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              Admin Dashboard – overview and quick actions
            </Typography>
          </Box>
        </Stack>

        {/* Stats */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <DashboardStatCard
              icon={<ApartmentIcon />}
              label="Properties"
              value={propertyCount}
              color="#1976d2"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <DashboardStatCard
              icon={<GroupsIcon />}
              label="Tenants"
              value={tenantCount}
              color="#2e7d32"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <DashboardStatCard
              icon={<PaidIcon />}
              label="Total Income"
              value={`KES ${totalIncome.toLocaleString()}`}
              color="#f9a825"
            />
          </Grid>
        </Grid>

        <Divider sx={{ my: 3 }} />

        {/* Quick Actions */}
        <Grid container spacing={4} sx={{ mb: 4 }}>
          {/* Register Caretaker */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 260
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  Register Caretaker
                </Typography>
                <Typography color="text.secondary">
                  Add a new caretaker for a property.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  variant="contained"
                  color="primary"
                  fullWidth
                  href="/register-caretaker"
                >
                  Register Caretaker
                </Button>
              </CardActions>
            </Card>
          </Grid>

          {/* Register Tenant */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 260
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  Register Tenant
                </Typography>
                <Typography color="text.secondary">
                  Add a new tenant to a vacant unit.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  variant="contained"
                  color="secondary"
                  fullWidth
                  href="/register-tenant"
                >
                  Register Tenant
                </Button>
              </CardActions>
            </Card>
          </Grid>

          {/* Manage Tenants */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 260
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                  <PeopleOutlineIcon sx={{ fontSize: 28, mr: 1 }} color="primary" />
                  <Typography variant="h6" fontWeight={600}>
                    Manage Tenants
                  </Typography>
                </Box>
                <Typography color="text.secondary">
                  View, edit, or remove tenants across all properties.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  variant="outlined"
                  color="primary"
                  fullWidth
                  href="/tenants"
                >
                  View Tenants
                </Button>
              </CardActions>
            </Card>
          </Grid>

          {/* Send Notice */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 260
              }}
            >
              <CardContent
                sx={{
                  flexGrow: 1,
                  display: "flex",
                  flexDirection: "column"
                }}
              >
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  Send Notice
                </Typography>
                <TextField
                  label="Write Notice"
                  fullWidth
                  multiline
                  minRows={3}
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                  sx={{ mb: 1, flexGrow: 1 }}
                />
                {noticeMsg && <Alert severity="info">{noticeMsg}</Alert>}
              </CardContent>
              <CardActions>
                <Button
                  variant="contained"
                  color="info"
                  fullWidth
                  onClick={handleSendNotice}
                >
                  Send Notice
                </Button>
              </CardActions>
            </Card>
          </Grid>
        </Grid>

        <Divider sx={{ my: 4 }} />

        {/* Maintenance & Vacate Cards */}
        <Grid container spacing={4} sx={{ mb: 4 }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 180
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  Maintenance Requests
                </Typography>
                <Typography color="text.secondary">
                  View and manage submitted maintenance issues.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  variant="contained"
                  color="warning"
                  fullWidth
                  href="/maintenance-requests"
                >
                  Go to Maintenance
                </Button>
              </CardActions>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={2}
              sx={{
                borderRadius: 3,
                display: "flex",
                flexDirection: "column",
                minHeight: 180
              }}
            >
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  Vacate Notices
                </Typography>
                <Typography color="text.secondary">
                  Review tenant move-out notices.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  variant="contained"
                  color="error"
                  fullWidth
                  href="/vacate-notices"
                >
                  View Vacate Notices
                </Button>
              </CardActions>
            </Card>
          </Grid>
        </Grid>

        {/* Payments Table */}
        {canViewTenantPayments ? (
          <>
            <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>
              Tenant Rent Payments
            </Typography>
            <FormControl sx={{ mb: 2, minWidth: 200 }}>
              <InputLabel>Month</InputLabel>
              <Select
                value={selectedMonth}
                label="Month"
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {months.map((m, i) => (
                  <MenuItem key={m} value={i}>
                    {m}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Paper elevation={1} sx={{ overflowX: "auto" }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><b>Name</b></TableCell>
                    <TableCell><b>Email</b></TableCell>
                    <TableCell><b>Phone</b></TableCell>
                    <TableCell><b>Property</b></TableCell>
                    <TableCell><b>Unit</b></TableCell>
                    <TableCell><b>Status</b></TableCell>
                    <TableCell><b>Amount</b></TableCell>
                    <TableCell><b>Paid On</b></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tenants.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8}>
                        <Typography color="text.secondary" align="center">
                          No data for this month.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    tenants.map((t) => (
                      <TableRow key={t._id}>
                        <TableCell>{t.tenant?.name || t.name}</TableCell>
                        <TableCell>{t.tenant?.email || t.email}</TableCell>
                        <TableCell>{t.tenant?.phone || t.phone}</TableCell>
                        <TableCell>{t.property?.name}</TableCell>
                        <TableCell>{t.unit?.number}</TableCell>
                        <TableCell>
                          <Alert
                            severity={
                              t.status === "completed" ? "success" : "warning"
                            }
                          >
                            {t.status === "completed" ? "Paid" : "Not paid"}
                          </Alert>
                        </TableCell>
                        <TableCell>
                          {t.amount ? `KES ${t.amount}` : "-"}
                        </TableCell>
                        <TableCell>
                          {t.date
                            ? new Date(t.date).toLocaleDateString()
                            : "-"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Paper>
          </>
        ) : (
          <Typography color="error" sx={{ mt: 2 }}>
            You do not have permission to view tenant payments.
          </Typography>
        )}
      </Paper>
    </Box>
  );
}