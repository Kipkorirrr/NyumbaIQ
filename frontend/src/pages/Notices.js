import React, { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  CircularProgress,
  Button
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";
import { useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Notices() {
  const [notices, setNotices] = useState(null);
  const [hideRead, setHideRead] = useState(false);
  const { user, token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    api.get("/notices", { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setNotices(res.data))
      .catch((err) => {
        console.error("Failed to fetch notices", err);
        setNotices([]);
      });
  }, [token]);

  useEffect(() => {
    if (!notices || !user?._id) return;
    notices.forEach((n) => {
      if (!n.readBy?.includes(user._id)) {
        api.post(`/notices/${n._id}/read`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        }).catch((err) =>
          console.error(`Failed to mark notice ${n._id} as read`, err)
        );
      }
    });
  }, [notices, user, token]);

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notices/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotices((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.error("Failed to delete notice", err);
    }
  };

  if (!notices) {
    return (
      <Box sx={{ textAlign: "center", mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  const filteredNotices = hideRead
    ? notices.filter((n) => !n.readBy?.includes(user._id))
    : notices;

  return (
    <Box sx={{ maxWidth: 700, mx: "auto", mt: 4 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/tenant")}
        sx={{ mb: 2, color: "text.primary" }}
      >
        Back to Dashboard
      </Button>

      <Typography variant="h5" gutterBottom>Property Notices</Typography>

      <Button
        onClick={() => setHideRead((prev) => !prev)}
        color="secondary"
        sx={{ mb: 3 }}
      >
        {hideRead ? "Show All Notices" : "Hide Read Notices"}
      </Button>

      {filteredNotices.length === 0 ? (
        <Typography variant="body1" sx={{ textAlign: "center" }}>
          No relevant notices found.
        </Typography>
      ) : (
        filteredNotices.map((n) => {
          const isRead = n.readBy?.includes(user._id);
          return (
            <Paper
              key={n._id}
              sx={{
                p: 2,
                mb: 2,
                opacity: isRead ? 0.65 : 1,
                transition: "opacity 0.3s"
              }}
            >
              <Typography variant="subtitle1">
                <strong>{n.content}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Sent by: {n.sender} · {new Date(n.createdAt).toLocaleString()}
                {n.property && <> · Property: {n.property.name || n.property}</>}
              </Typography>
              {isRead && (
                <Box sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => handleDelete(n._id)}
                    startIcon={<DeleteIcon />}
                  >
                    Delete
                  </Button>
                </Box>
              )}
            </Paper>
          );
        })
      )}
    </Box>
  );
}