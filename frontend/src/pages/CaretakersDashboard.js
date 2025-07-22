import React, { useEffect, useState } from "react";
import api from "../api";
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
  Stack
} from "@mui/material";
import PersonAddAltIcon from "@mui/icons-material/PersonAddAlt";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import BuildIcon from "@mui/icons-material/Build";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import { useNavigate } from "react-router-dom";

const months = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const getMonthString = (monthIdx) => {
  const now = new Date();
  return `${now.getFullYear()}-${String(monthIdx + 1).padStart(2, "0")}`;
};

export default function CaretakersDashboard() {
  const navigate = useNavigate();

  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [stats, setStats] = useState({
    totalTenants: 0,
    totalProperties: 0,
    totalPayments: 0,
    totalAmountCollected: 0
  });
  const [payments, setPayments] = useState([]);
  const [notices, setNotices] = useState([]);
  const [properties, setProperties] = useState([]);
  const [noticeContent, setNoticeContent] = useState("");
  const [noticeProperty, setNoticeProperty] = useState("");
  const [alert, setAlert] = useState({ type: "", text: "" });
  const [maintenanceCount, setMaintenanceCount] = useState(0);

  // Load assigned properties
  useEffect(() => {
    api.get("/caretaker/properties")
      .then(res => setProperties(res.data))
      .catch(() => setProperties([]));
  }, []);

  // Load stats, payments, notices, maintenance count whenever month changes
  useEffect(() => {
    const monthStr = getMonthString(selectedMonth);

    api.get(`/caretaker/stats?month=${monthStr}`)
      .then(res => setStats(res.data));

    api.get(`/caretaker/payments?month=${monthStr}`)
      .then(res => setPayments(res.data));

    api.get("/caretaker/notices")
      .then(res => setNotices(res.data));

    api.get("/caretaker/maintenance-requests")
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : [];
        setMaintenanceCount(data.length);
      })
      .catch(() => setMaintenanceCount(0));
  }, [selectedMonth]);

  // Send a custom notice to property
  const handleSendNotice = async () => {
    if (!noticeContent || !noticeProperty) {
      setAlert({ type: "warning", text: "Select property and write notice" });
      return;
    }
    try {
      await api.post("/caretaker/notices", {
        content: noticeContent,
        propertyId: noticeProperty
      });
      setAlert({ type: "success", text: "Notice sent!" });
      setNoticeContent("");
      setNoticeProperty("");
      api.get("/caretaker/notices").then(res => setNotices(res.data));
    } catch {
      setAlert({ type: "error", text: "Error sending notice" });
    }
  };

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", mt: 5, px: 2 }}>
      <Paper elevation={4} sx={{ p: 4, borderRadius: 4 }}>
        <Typography
          variant="h3"
          align="center"
          gutterBottom
          color="secondary"
          sx={{ fontWeight: 700, letterSpacing: 2 }}
        >
          Caretaker Dashboard
        </Typography>
        <Divider sx={{ my: 3 }} />

        {/* Assigned properties info */}
        <Alert severity="info" sx={{ mb: 2 }}>
          {properties.length === 0
            ? "You are not assigned to any property."
            : properties.length === 1
            ? <>You are managing: <b>{properties[0].name}</b></>
            : <>You are managing: <b>{properties.map(p => p.name).join(", ")}</b></>
          }
        </Alert>

        {/* Summary stats */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={6} sm={3}>
            <Typography><b>Properties:</b> {stats.totalProperties}</Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography><b>Tenants:</b> {stats.totalTenants}</Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography><b>Payments:</b> {stats.totalPayments}</Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography><b>Total Income:</b> KES {stats.totalAmountCollected}</Typography>
          </Grid>
        </Grid>

        {/* Action cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <PersonAddAltIcon color="secondary" sx={{ fontSize: 34, mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>Register Tenant</Typography>
                </Box>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  Add a new tenant to a unit in your assigned property.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  fullWidth
                  variant="contained"
                  color="secondary"
                  onClick={() => navigate("/register-tenant")}
                >
                  Register Tenant
                </Button>
              </CardActions>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <PeopleOutlineIcon color="primary" sx={{ fontSize: 34, mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>Manage Tenants</Typography>
                </Box>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  View, delete, or manage tenants for your property.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  fullWidth
                  variant="outlined"
                  color="primary"
                  onClick={() => navigate("/tenants")}
                >
                  View Tenants
                </Button>
              </CardActions>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <BuildIcon color="warning" sx={{ fontSize: 34, mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Maintenance Requests
                  </Typography>
                </Box>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  {maintenanceCount > 0
                    ? `You have ${maintenanceCount} request${maintenanceCount > 1 ? "s" : ""}`
                    : "No pending requests."
                  }
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  fullWidth
                  variant="contained"
                  color="warning"
                  onClick={() => navigate("/maintenance-requests")}
                >
                  Go to Maintenance
                </Button>
              </CardActions>
            </Card>
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <ExitToAppIcon color="error" sx={{ fontSize: 34, mr: 1 }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>Vacate Notices</Typography>
                </Box>
                <Typography color="text.secondary" sx={{ mt: 1 }}>
                  See tenants who plan to move out soon.
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  fullWidth
                  variant="contained"
                  color="error"
                  onClick={() => navigate("/vacate-notices")}
                >
                  View Notices
                </Button>
              </CardActions>
            </Card>
          </Grid>
        </Grid>

        {/* Month selector */}
        <FormControl sx={{ mb: 2, minWidth: 200 }}>
          <InputLabel>Month</InputLabel>
          <Select
            value={selectedMonth}
            label="Month"
            onChange={e => setSelectedMonth(e.target.value)}
          >
            {months.map((m, i) => (
              <MenuItem key={m} value={i}>{m}</MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Payments table */}
        <Typography variant="h6" sx={{ mt: 2 }}>Tenant Payments</Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          {properties.length === 0
            ? "No property assigned."
            : properties.length === 1
            ? <>Showing payments for: <b>{properties[0].name}</b></>
            : <>Showing payments for: <b>{properties.map(p => p.name).join(", ")}</b></>
          }
        </Alert>
        <Paper sx={{ overflowX: "auto", mb: 3 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Property</TableCell>
                <TableCell>Unit</TableCell>
                <TableCell>Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Paid On</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    No payments for your property this month.
                  </TableCell>
                </TableRow>
              ) : (
                payments.map(p => (
                  <TableRow key={p._id}>
                    <TableCell>{p.tenant?.name}</TableCell>
                    <TableCell>{p.property?.name}</TableCell>
                    <TableCell>{p.unit?.number}</TableCell>
                    <TableCell>{p.amount}</TableCell>
                    <TableCell>
                      {p.status === "completed" ? "Paid" : "Not paid"}
                    </TableCell>
                    <TableCell>
                      {p.date ? new Date(p.date).toLocaleDateString() : "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>

        {/* Send notice UI */}
        <Typography variant="h6">Send Notice to Property</Typography>
        <Stack direction="row" gap={2} alignItems="center" sx={{ mb: 2 }}>
          <FormControl sx={{ minWidth: 200 }}>
            <InputLabel>Property</InputLabel>
            <Select
              value={noticeProperty}
              label="Property"
              onChange={e => setNoticeProperty(e.target.value)}
            >
              {properties.map(p => (
                <MenuItem key={p._id} value={p._id}>{p.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Notice"
            value={noticeContent}
            onChange={e => setNoticeContent(e.target.value)}
            sx={{ minWidth: 300 }}
          />
          <Button variant="contained" onClick={handleSendNotice}>
            Send
          </Button>
        </Stack>
        {alert.text && (
          <Alert severity={alert.type} sx={{ mb: 2 }}>
            {alert.text}
          </Alert>
        )}

        {/* Notices table */}
        <Typography variant="h6" sx={{ mt: 2 }}>
          Notices for Your Properties
        </Typography>
        <Paper sx={{ overflowX: "auto" }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Property</TableCell>
                <TableCell>Sender</TableCell>
                <TableCell>Content</TableCell>
                <TableCell>Date</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {notices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4}>No notices found.</TableCell>
                </TableRow>
              ) : (
                notices.map(n => (
                  <TableRow key={n._id}>
                    <TableCell>{n.property?.name}</TableCell>
                    <TableCell>
                      {n.senderRole === "landlord" ? "Landlord" : "Caretaker"}
                    </TableCell>
                    <TableCell>{n.content}</TableCell>
                    <TableCell>
                      {n.createdAt
                        ? new Date(n.createdAt).toLocaleDateString()
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>
      </Paper>
    </Box>
  );
}