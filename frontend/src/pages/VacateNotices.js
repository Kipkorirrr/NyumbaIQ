import React, { useEffect, useState } from "react";
import {
  Box, Grid, Paper, Typography, Avatar, Divider
} from "@mui/material";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function VacateNotices() {
  const [tenants, setTenants] = useState([]);
  const { user } = useAuth();

 useEffect(() => {
  if (!user?.role) return;

  const endpoint = user.role === "admin"
    ? "/admin/vacate-notices"
    : "/caretaker/vacate-notices";

  api.get(endpoint)
    .then(res => setTenants(res.data || []))
    .catch(() => setTenants([]));
}, [user.role]);

  return (
    <Box sx={{ maxWidth: 1100, mx: "auto", mt: 4, px: 2 }}>
      <Typography variant="h4" sx={{ mb: 3 }}>Vacate Notices</Typography>
      {tenants.length === 0 ? (
        <Typography>No vacate notices found.</Typography>
      ) : (
        <Grid container spacing={3}>
          {tenants.map((t) => (
            <Grid size={{ xs: 12, md: 6 }} key={t.tenantId}>
              <Paper elevation={3} sx={{ p: 3, borderRadius: 3 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <Avatar>{t.name?.[0]?.toUpperCase() || "T"}</Avatar>
                  <Box>
                    <Typography fontWeight={600}>{t.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Unit: {t.unit?.number || t.unitId?.number || "—"} · Property: {t.property?.name || t.propertyId?.name || "—"}
                    </Typography>
                  </Box>
                </Box>

                <Divider sx={{ my: 2 }} />

                <Typography variant="body2" sx={{ mb: 1 }}>
                  <b>Move-out Date:</b>{" "}
                  {new Date(t.vacateNotice.moveOutDate).toLocaleDateString()}
                </Typography>
                <Typography variant="body2">
                  <b>Message:</b> {t.vacateNotice.content}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}