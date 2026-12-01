import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";

const apiBase = process.env.REACT_APP_API_URL
  ? `${process.env.REACT_APP_API_URL}/api`
  : "http://localhost:5000/api";

export default function Explore() {
  const theme = useTheme();
  const pinIcon = useMemo(() => L.divIcon({
    className: "",
    html: `<div style="background:${theme.palette.primary.main};width:18px;height:18px;border-radius:50%;border:3px solid ${theme.palette.background.paper};box-shadow:0 2px 8px ${alpha(theme.palette.common.black, 0.35)}"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  }), [theme]);
  const [units, setUnits] = useState([]);
  const [filters, setFilters] = useState({ minRent: "", maxRent: "", bedrooms: "" });
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    requestType: "VIEWING",
    message: "",
    preferredDate: ""
  });
  const [status, setStatus] = useState(null);

  const loadUnits = useCallback(async () => {
    const params = {};
    if (filters.minRent) params.minRent = filters.minRent;
    if (filters.maxRent) params.maxRent = filters.maxRent;
    if (filters.bedrooms !== "") params.bedrooms = filters.bedrooms;
    const response = await axios.get(`${apiBase}/explore/units`, { params });
    setUnits(response.data.units || []);
  }, [filters]);

  useEffect(() => {
    loadUnits();
  }, [loadUnits]);

  const positions = useMemo(
    () => units
      .filter((unit) => unit.property?.location?.latitude && unit.property?.location?.longitude)
      .map((unit) => ({
        unit,
        position: [unit.property.location.latitude, unit.property.location.longitude]
      })),
    [units]
  );

  const center = positions.length
    ? positions[0].position
    : [-1.286389, 36.817223];

  const submitLead = async (event) => {
    event.preventDefault();
    setStatus(null);
    try {
      await axios.post(`${apiBase}/explore/leads`, {
        ...form,
        propertyId: selected.property._id,
        unitId: selected.id
      });
      setStatus({ severity: "success", text: "Viewing/application request submitted." });
      setSelected(null);
      setForm({ name: "", email: "", phone: "", requestType: "VIEWING", message: "", preferredDate: "" });
    } catch (error) {
      setStatus({
        severity: "error",
        text: error.response?.data?.error || "Could not submit your request."
      });
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", p: { xs: 2, md: 4 } }}>
      <Box sx={{ maxWidth: 1400, mx: "auto" }}>
        <Typography variant="h3" fontWeight={800} mb={1}>Find your next home</Typography>
        <Typography color="text.secondary" mb={3}>Browse verified vacant units across NyumbaIQ properties.</Typography>

        {status && <Alert severity={status.severity} sx={{ mb: 2 }}>{status.text}</Alert>}

        <Stack direction={{ xs: "column", md: "row" }} spacing={2} mb={3}>
          <TextField
            label="Minimum rent"
            type="number"
            value={filters.minRent}
            onChange={(event) => setFilters({ ...filters, minRent: event.target.value })}
          />
          <TextField
            label="Maximum rent"
            type="number"
            value={filters.maxRent}
            onChange={(event) => setFilters({ ...filters, maxRent: event.target.value })}
          />
          <TextField
            select
            label="Bedrooms"
            value={filters.bedrooms}
            onChange={(event) => setFilters({ ...filters, bedrooms: event.target.value })}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">Any</MenuItem>
            {[0, 1, 2, 3, 4, 5].map((bedrooms) => (
              <MenuItem key={bedrooms} value={bedrooms}>{bedrooms === 0 ? "Studio" : `${bedrooms} bedroom${bedrooms > 1 ? "s" : ""}`}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={loadUnits}>Search</Button>
        </Stack>

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Box sx={{ height: 540, borderRadius: 3, overflow: "hidden", boxShadow: 2 }}>
              <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {positions.map(({ unit, position }) => (
                  <Marker key={unit.id} position={position} icon={pinIcon}>
                    <Popup>
                      <strong>{unit.property.name}</strong><br />
                      Unit {unit.number}<br />
                      KES {unit.rent?.toLocaleString() || "—"} / month
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </Box>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={2}>
              {units.map((unit) => (
                <Card key={unit.id} elevation={2}>
                  <CardContent>
                    <Typography variant="h6" fontWeight={700}>{unit.property.name} · Unit {unit.number}</Typography>
                    <Typography color="text.secondary">{unit.property.address}</Typography>
                    <Typography mt={1}>{unit.description || "Vacant residential unit"}</Typography>
                    <Typography mt={1}>
                      {unit.bedrooms === 0 ? "Studio" : `${unit.bedrooms} bedroom${unit.bedrooms > 1 ? "s" : ""}`}
                      {unit.bathrooms ? ` · ${unit.bathrooms} bathroom${unit.bathrooms > 1 ? "s" : ""}` : ""}
                    </Typography>
                    <Typography variant="h6" color="primary" mt={1}>
                      KES {unit.rent?.toLocaleString() || "—"} / month
                    </Typography>
                    <Button variant="contained" sx={{ mt: 2 }} onClick={() => setSelected(unit)}>
                      Request viewing / apply
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {units.length === 0 && (
                <Alert severity="info">No vacant units match your filters.</Alert>
              )}
            </Stack>
          </Grid>
        </Grid>
      </Box>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Request viewing or apply</DialogTitle>
        <form onSubmit={submitLead}>
          <DialogContent>
            <Stack spacing={2}>
              <TextField label="Full name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              <TextField label="Email" type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              <TextField label="Phone" required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
              <TextField select label="Request type" value={form.requestType} onChange={(event) => setForm({ ...form, requestType: event.target.value })}>
                <MenuItem value="VIEWING">Request viewing</MenuItem>
                <MenuItem value="APPLICATION">Submit application</MenuItem>
              </TextField>
              <TextField label="Preferred date" type="date" InputLabelProps={{ shrink: true }} value={form.preferredDate} onChange={(event) => setForm({ ...form, preferredDate: event.target.value })} />
              <TextField label="Message" multiline rows={3} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelected(null)}>Cancel</Button>
            <Button type="submit" variant="contained">Submit request</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
