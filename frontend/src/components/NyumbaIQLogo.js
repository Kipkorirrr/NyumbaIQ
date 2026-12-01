import React from "react";
import { Box, Typography } from "@mui/material";

export default function NyumbaIQLogo({ size = 38, showWordmark = true, sx = {}, wordmarkColor = "inherit" }) {
  return (
    <Box
      component="span"
      aria-label="NyumbaIQ"
      sx={{ display: "inline-flex", alignItems: "center", gap: 1, color: "inherit", ...sx }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        role="img"
        aria-hidden="true"
      >
        <path d="M6 22.5 24 7l18 15.5" stroke="#334155" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 20.5V41h24V20.5" stroke="#334155" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16.5 29h5l3-6 4 12 3-6h4" stroke="#10B981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {showWordmark && (
        <Typography component="span" sx={{ color: wordmarkColor, fontWeight: 900, fontSize: Math.max(16, size * .52), letterSpacing: "-.045em", lineHeight: 1 }}>
          NyumbaIQ
        </Typography>
      )}
    </Box>
  );
}
