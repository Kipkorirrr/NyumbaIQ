import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";
import api from "../api";

export default function SuperAdminOrganizations() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/platform/organizations");
      setOrganizations(response.data.organizations || []);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not load landlord organizations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOrganizations(); }, [loadOrganizations]);

  const verifyOwner = async organization => {
    setUpdating(`${organization._id}-verify`);
    setError("");
    try {
      const response = await api.patch(`/admin/platform/organizations/${organization._id}/verify`);
      setOrganizations(current => current.map(item =>
        item._id === organization._id ? response.data.organization : item
      ));
      setSuccess(`${organization.name} is now verified.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not verify this owner.");
    } finally {
      setUpdating("");
    }
  };

  const updateStatus = async (organization, status) => {
    setUpdating(`${organization._id}-${status}`);
    setError("");
    try {
      const response = await api.patch(`/admin/platform/organizations/${organization._id}/status`, { status });
      setOrganizations(current => current.map(item =>
        item._id === organization._id ? { ...item, ...response.data.organization } : item
      ));
      setSuccess(`${organization.name} is now ${status.toLowerCase()}.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Could not update organization status.");
    } finally {
      setUpdating("");
    }
  };

  return (
    <Box sx={{ width: "100%", maxWidth: 1200, mx: "auto", py: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" fontWeight={800}>Landlord governance</Typography>
          <Typography color="text.secondary">Review verification and organization account status.</Typography>
        </Box>
        <Button onClick={loadOrganizations} disabled={loading || Boolean(updating)}>Refresh</Button>
      </Stack>
      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess("")} sx={{ mb: 2 }}>{success}</Alert>}
      {loading ? (
        <Box sx={{ minHeight: 300, display: "grid", placeItems: "center" }}><CircularProgress color="success" /></Box>
      ) : (
        <Paper sx={{ overflowX: "auto" }}>
          <Table sx={{ minWidth: 760 }}>
            <TableHead><TableRow><TableCell>Owner / organization</TableCell><TableCell>Portfolio type</TableCell><TableCell align="center">Verification</TableCell><TableCell align="center">Account</TableCell><TableCell align="center">Actions</TableCell></TableRow></TableHead>
            <TableBody>
              {organizations.map(organization => (
                <TableRow key={organization._id}>
                  <TableCell>
                    <Typography fontWeight={750}>{organization.owner?.name || organization.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{organization.owner?.email || organization.slug}</Typography>
                    <Typography variant="caption" display="block" color="text.secondary">{organization.name}</Typography>
                  </TableCell>
                  <TableCell>{organization.type === "AGENCY" ? "Agency" : "Independent"}</TableCell>
                  <TableCell align="center"><Chip size="small" label={organization.isVerified ? "Verified" : "Pending verification"} color={organization.isVerified ? "success" : "warning"} /></TableCell>
                  <TableCell align="center"><Chip size="small" label={organization.status} color={organization.status === "ACTIVE" ? "success" : organization.status === "SUSPENDED" ? "error" : "default"} /></TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap>
                      {!organization.isVerified && (
                        <Button size="small" variant="contained" disabled={Boolean(updating)} onClick={() => verifyOwner(organization)}>
                          {updating === `${organization._id}-verify` ? "Verifying…" : "Verify owner"}
                        </Button>
                      )}
                      {organization.status === "SUSPENDED" ? (
                        <Button size="small" disabled={Boolean(updating)} onClick={() => updateStatus(organization, "ACTIVE")}>
                          {updating === `${organization._id}-ACTIVE` ? "Activating…" : "Activate"}
                        </Button>
                      ) : (
                        <Button size="small" color="error" disabled={Boolean(updating)} onClick={() => updateStatus(organization, "SUSPENDED")}>
                          {updating === `${organization._id}-SUSPENDED` ? "Suspending…" : "Suspend"}
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {!organizations.length && <TableRow><TableCell colSpan={5}>No landlord organizations have registered yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
}
