import React, { useEffect, useState } from "react";
import {
  Box, Typography, Paper, Chip, Button,
  Grid, Avatar, Divider
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import api from "../../api.js";
import { useAuth } from "../../context/AuthContext";

export default function MaintenanceList() {
  const [requests, setRequests] = useState([]);
  const { user } = useAuth();
  const role = user?.role;

  const listEndpoint =
    role === "admin"
      ? "/admin/maintenance-requests"
      : role === "caretaker"
      ? "/caretaker/maintenance-requests"
      : "/maintenance";

  const resolveEndpointBase = listEndpoint; // same base URL

  useEffect(() => {
    api.get(listEndpoint)
      .then(res => {
        const data = res.data;
        setRequests(Array.isArray(data) ? data : Array.isArray(data?.requests) ? data.requests : []);
      })
      .catch(() => setRequests([]));
  }, [listEndpoint]);

  const resolveRequest = async (id) => {
    try {
      // PATCH /maintenance-requests/:id
      await api.patch(`${resolveEndpointBase}/${id}`);
      setRequests(prev =>
        prev.map(r => r._id === id ? { ...r, status: "completed" } : r)
      );
    } catch {
      alert("Failed to mark request as completed.");
    }
  };

  const getStatusChip = (status) => {
    const colors = {
      pending: "warning",
      "in progress": "info",
      completed: "success"
    };
    return <Chip label={status} color={colors[status]} size="small" />;
  };

  return (
    <Box sx={{ maxWidth: 1100, mx: "auto", mt: 4, px: 2 }}>
      <Typography variant="h4" gutterBottom>
        Maintenance Requests
      </Typography>

      {requests.length === 0 ? (
        <Typography>No maintenance requests found.</Typography>
      ) : (
        <Grid container spacing={3}>
          {requests.map((r) => (
            <Grid size={{ xs: 12, md: 6 }} key={r._id}>
              <Paper elevation={3} sx={{ p: 3, borderRadius: 3 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                  <Avatar>{r.tenant?.name?.[0] || "?"}</Avatar>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={600}>
                      {r.tenant?.name || "—"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Unit: {r.unit?.number || "—"} · Property: {r.property?.name || "—"}
                    </Typography>
                  </Box>
                  <Box sx={{ ml: "auto" }}>{getStatusChip(r.status)}</Box>
                </Box>

                <Divider sx={{ mb: 2 }} />

                <Typography variant="body2" sx={{ mb: 1 }}>
                  <b>Description:</b> {r.description}
                </Typography>

                {r.photos?.length > 0 && (
                  <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                    {r.photos.map((img, i) => (
                      <Box
                        component="img"
                        key={i}
                        src={`/${img}`}
                        alt="evidence"
                        width={100}
                        sx={theme => ({
                          borderRadius: "4px",
                          boxShadow: `0 2px 6px ${alpha(theme.palette.common.black, 0.15)}`
                        })}
                      />
                    ))}
                  </Box>
                )}

                <Typography variant="caption" color="text.secondary">
                  Submitted on: {new Date(r.createdAt).toLocaleDateString()}
                </Typography>

                {r.status !== "completed" && (role === "admin" || role === "caretaker") && (
                  <Button
                    variant="contained"
                    color="success"
                    size="small"
                    sx={{ mt: 2 }}
                    onClick={() => resolveRequest(r._id)}
                  >
                    Mark as Completed
                  </Button>
                )}
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}