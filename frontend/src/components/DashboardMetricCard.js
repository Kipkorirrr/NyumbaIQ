import React from "react";
import { Avatar, Box, Card, CardContent, Typography } from "@mui/material";

export default function DashboardMetricCard({ icon, label, value, note }) {
  return (
    <Card variant="outlined" sx={{ height: "100%", border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper", boxShadow: 1 }}>
      <CardContent sx={{ p: 2.5, height: "100%", "&:last-child": { pb: 2.5 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Avatar sx={{ width: 44, height: 44, bgcolor: "action.hover", color: "primary.main", flexShrink: 0 }}>
            {icon}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary" align="left">{label}</Typography>
            <Typography variant="h5" color="text.primary" fontWeight={850} align="left" sx={{ overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}>
              {value}
            </Typography>
          </Box>
        </Box>
        {note && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>{note}</Typography>}
      </CardContent>
    </Card>
  );
}
