import React, { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  DialogActions,
  Alert,
  Stack,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  Button 
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { normalizePortalRole } from "../../utils/portal";

export default function TenantList() {
  const { user } = useAuth();
  const role = normalizePortalRole(user?.role);
  const isAdmin = role === "ORG_OWNER" || role === "SUPER_ADMIN";
  const basePath = isAdmin ? "/admin/tenants" : "/caretaker/tenants";
  const propertyPath = isAdmin ? "/admin/properties" : "/caretaker/properties";
  const unitPath = isAdmin ? "/admin/units" : "/caretaker/units";

  const [tenants, setTenants] = useState([]);
  const [units, setUnits] = useState([]);
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState("");
  const [alert, setAlert] = useState({ type: "", text: "" });
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    api.get(propertyPath)
      .then(res => setProperties(res.data))
      .catch(() => setProperties([]));
  }, [propertyPath]);

  useEffect(() => {
    const url = isAdmin && selectedProperty
      ? `${basePath}?property=${selectedProperty}`
      : basePath;
    api.get(url)
      .then(res => setTenants(res.data))
      .catch(() => setTenants([]));
  }, [basePath, selectedProperty, isAdmin]);

  useEffect(() => {
    const unitURL = selectedProperty
      ? `${unitPath}?property=${selectedProperty}`
      : unitPath;
    api.get(unitURL)
      .then(res => setUnits(res.data))
      .catch(() => setUnits([]));
  }, [unitPath, selectedProperty]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this tenant?")) return;
    try {
      await api.delete(`${basePath}/${id}`);
      setTenants(t => t.filter(x => x._id !== id));
    } catch {
      setAlert({ type: "error", text: "Failed to delete tenant." });
    }
  };

  const handleEditOpen = (tenant) => {
    setEditing({
      _id: tenant._id,
      name: tenant.name || "",
      email: tenant.email || "",
      phone: tenant.phone || "",
      unitId: tenant.unitId?._id || "",
      propertyId: tenant.propertyId?._id || ""
    });
    setSelectedProperty(tenant.propertyId?._id || "");
    setAlert({ type: "", text: "" });
  };

  const handleEditChange = (field, value) => {
    setEditing(e => ({ ...e, [field]: value }));
  };

  const handleSave = async () => {
    try {
      const { _id, name, email, phone, unitId } = editing;
      const payload = { name, email, phone, unitId };
      const res = await api.patch(`${basePath}/${_id}`, payload);
      setTenants(t => t.map(x => (x._id === _id ? res.data : x)));
      setEditing(null);
    } catch {
      setAlert({ type: "error", text: "Failed to save changes." });
    }
  };

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", mt: 4, px: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h4">Manage Tenants</Typography>
      </Stack>

      {isAdmin && (
        <FormControl sx={{ mb: 3, minWidth: 300 }}>
          <InputLabel>Filter by Property</InputLabel>
          <Select
            value={selectedProperty}
            label="Filter by Property"
            onChange={(e) => setSelectedProperty(e.target.value)}
          >
            <MenuItem value="">All Properties</MenuItem>
            {properties.map(p => (
              <MenuItem key={p._id} value={p._id}>
                {p.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {alert.text && <Alert severity={alert.type} sx={{ mb: 2 }}>{alert.text}</Alert>}

      <Paper sx={{ overflowX: "auto" }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell><b>Name</b></TableCell>
              <TableCell><b>Email</b></TableCell>
              <TableCell><b>Phone</b></TableCell>
              <TableCell><b>Property</b></TableCell>
              <TableCell><b>Unit</b></TableCell>
              <TableCell><b>Unit Type</b></TableCell>
              <TableCell align="right"><b>Actions</b></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tenants.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  No tenants found.
                </TableCell>
              </TableRow>
            ) : (
              tenants.map(t => (
                <TableRow key={t._id}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell>{t.email}</TableCell>
                  <TableCell>{t.phone}</TableCell>
                  <TableCell>{t.propertyId?.name || "-"}</TableCell>
                  <TableCell>{t.unitId?.number || "-"}</TableCell>
                  <TableCell>{t.unitId?.type || "-"}</TableCell>
                  <TableCell align="right">
                    <IconButton onClick={() => handleEditOpen(t)} sx={{ mr: 1 }}>
                      <EditIcon />
                    </IconButton>
                    <IconButton onClick={() => handleDelete(t._id)}>
                      <DeleteIcon color="error" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Paper>

      {editing && (
        <Dialog open onClose={() => setEditing(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Edit Tenant</DialogTitle>
          <DialogContent sx={{ display: "grid", gap: 2, pt: 1 }}>
            <TextField
              label="Name"
              value={editing.name}
              onChange={e => handleEditChange("name", e.target.value)}
            />
            <TextField
              label="Email"
              value={editing.email}
              onChange={e => handleEditChange("email", e.target.value)}
            />
            <TextField
              label="Phone"
              value={editing.phone}
              onChange={e => handleEditChange("phone", e.target.value)}
            />
            <FormControl fullWidth>
              <InputLabel>Unit</InputLabel>
              <Select
                value={editing.unitId}
                label="Unit"
                onChange={(e) => handleEditChange("unitId", e.target.value)}
              >
                {units.map(u => (
                  <MenuItem key={u._id} value={u._id}>
                    {u.number} – {u.type}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {alert.text && <Alert severity={alert.type}>{alert.text}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="contained" onClick={handleSave}>Save</Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}