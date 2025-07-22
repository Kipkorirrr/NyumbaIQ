import React, { useEffect, useState } from "react";
import api from "../../api.js";
import { Paper, Typography, Box, CircularProgress } from "@mui/material";

export default function NoticeList() {
  const [notices, setNotices] = useState(null);

  useEffect(() => {
    api.get("/notices").then((res) => setNotices(res.data));
  }, []);

  if (!notices) return <Box sx={{ textAlign: "center", mt: 4 }}><CircularProgress /></Box>;
  if (!notices.length) return <Typography>No notices found.</Typography>;

  return (
    <Box sx={{ maxWidth: 600, mx: "auto", mt: 4 }}>
      <Typography variant="h5" gutterBottom>Sent Notices</Typography>
      {notices.map((n) => (
        <Paper key={n._id} sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle1">
            <strong>{n.sender}</strong>
          </Typography>
          <Typography variant="body1">{n.content}</Typography>
          <Typography variant="caption" color="text.secondary">
            {new Date(n.createdAt).toLocaleString()}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}