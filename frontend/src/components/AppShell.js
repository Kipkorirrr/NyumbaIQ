import React, { useState } from "react";
import {
  AppBar, Avatar, Box, Drawer, IconButton, List, ListItemButton,
  ListItemIcon, ListItemText, Toolbar, Typography, useMediaQuery
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import PaymentsIcon from "@mui/icons-material/Payments";
import BuildIcon from "@mui/icons-material/Build";
import ReceiptIcon from "@mui/icons-material/Receipt";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import LogoutIcon from "@mui/icons-material/Logout";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { normalizePortalRole } from "../utils/portal";

const DRAWER_WIDTH = 248;

const navigationByRole = {
  TENANT: [
    { label: "Dashboard", icon: <DashboardIcon />, path: "/portal/tenant" },
    { label: "Payments", icon: <PaymentsIcon />, path: "/make-payment" },
    { label: "Receipts", icon: <ReceiptIcon />, path: "/receipts" },
    { label: "Maintenance", icon: <BuildIcon />, path: "/maintenance-request" },
    { label: "Notices", icon: <NotificationsActiveIcon />, path: "/notices" },
    { label: "Vacate notice", icon: <ExitToAppIcon />, path: "/vacate-notice" },
    { label: "Profile", icon: <AccountCircleIcon />, path: "/profile" }
  ],
  CARETAKER: [
    { label: "Dashboard", icon: <DashboardIcon />, path: "/portal/caretaker" },
    { label: "Tenants", icon: <PeopleIcon />, path: "/tenants" },
    { label: "Register tenant", icon: <PersonAddIcon />, path: "/register-tenant" },
    { label: "Maintenance", icon: <BuildIcon />, path: "/maintenance-requests" },
    { label: "Vacate notices", icon: <ReceiptIcon />, path: "/vacate-notices" },
    { label: "Payments", icon: <PaymentsIcon />, path: "/portal/caretaker/payments" },
    { label: "Property notices", icon: <ReceiptIcon />, path: "/portal/caretaker/notices" },
    { label: "Viewing inquiries", icon: <PeopleIcon />, path: "/portal/caretaker/inquiries" },
    { label: "Expenses", icon: <ReceiptIcon />, path: "/portal/caretaker/expenses" }
  ],
  ORG_OWNER: [
    { label: "Dashboard", icon: <DashboardIcon />, path: "/portal/landlord" },
    { label: "Properties", icon: <DashboardIcon />, path: "/portal/landlord/properties" },
    { label: "Tenants", icon: <PeopleIcon />, path: "/tenants" },
    { label: "Register tenant", icon: <PersonAddIcon />, path: "/register-tenant" },
    { label: "Register caretaker", icon: <PersonAddIcon />, path: "/register-caretaker" },
    { label: "Maintenance", icon: <BuildIcon />, path: "/maintenance-requests" },
    { label: "Vacate notices", icon: <ReceiptIcon />, path: "/vacate-notices" },
    { label: "Payments", icon: <PaymentsIcon />, path: "/portal/landlord/payments" },
    { label: "Viewing inquiries", icon: <PeopleIcon />, path: "/portal/landlord/inquiries" },
    { label: "Expenses", icon: <ReceiptIcon />, path: "/portal/landlord/expenses" },
    { label: "AI insights", icon: <DashboardIcon />, path: "/portal/landlord/insights" }
  ],
  SUPER_ADMIN: [
    { label: "Dashboard", icon: <DashboardIcon />, path: "/portal/admin" },
    { label: "Landlord governance", icon: <VerifiedUserRoundedIcon />, path: "/portal/admin/organizations" }
  ]
};

export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width:899.95px)");
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useAppTheme();

  if (!user || ["/", "/login", "/explore", "/register-landlord"].includes(location.pathname)) {
    return children;
  }

  const role = normalizePortalRole(user.role);
  const items = navigationByRole[role] || [];

  const drawer = (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Toolbar>
        <Avatar sx={{ bgcolor: "primary.main", mr: 1 }}>N</Avatar>
        <Typography fontWeight={900}>NyumbaIQ</Typography>
      </Toolbar>
      <List sx={{ px: 1, overflowY: "auto" }}>
        {items.map((item) => (
          <ListItemButton
            key={item.path}
            selected={location.pathname === item.path}
            onClick={() => { navigate(item.path); setOpen(false); }}
            sx={{ borderRadius: 2, mb: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 42 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
      <Box sx={{ mt: "auto", px: 1, pb: 2 }}>
        <ListItemButton onClick={toggleMode} sx={{ borderRadius: 2 }}>
          <ListItemIcon sx={{ minWidth: 42 }}>
            {mode === "light" ? React.createElement(Brightness4Icon) : React.createElement(Brightness7Icon)}
          </ListItemIcon>
          <ListItemText primary={mode === "light" ? "Dark mode" : "Light mode"} />
        </ListItemButton>
        <ListItemButton onClick={() => { logout(); navigate("/login"); }} sx={{ borderRadius: 2 }}>
          <ListItemIcon sx={{ minWidth: 42 }}>{React.createElement(LogoutIcon)}</ListItemIcon>
          <ListItemText primary="Sign out" />
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", width: "100%", overflowX: "hidden", bgcolor: "background.default" }}>
      <AppBar position="fixed" elevation={0} sx={{ display: { xs: "block", md: "none" }, bgcolor: "background.paper", color: "text.primary", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar>
          <IconButton edge="start" onClick={() => setOpen(true)}>{React.createElement(MenuIcon)}</IconButton>
          <Typography fontWeight={800} sx={{ ml: 1 }}>NyumbaIQ</Typography>
          <IconButton
            sx={{ ml: "auto" }}
            onClick={toggleMode}
            aria-label={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
            title={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
          >
            {mode === "light" ? React.createElement(Brightness4Icon) : React.createElement(Brightness7Icon)}
          </IconButton>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        className="app-shell-nav"
        aria-label="Primary navigation"
        sx={{ width: { xs: 0, md: DRAWER_WIDTH }, flexShrink: { md: 0 }, p: 0, bgcolor: "transparent", color: "inherit", display: "block" }}
      >
        <Drawer
          variant={isMobile ? "temporary" : "permanent"}
          open={isMobile ? open : true}
          onClose={() => setOpen(false)}
          sx={{
            width: isMobile ? 0 : DRAWER_WIDTH,
            flexShrink: 0
          }}
          PaperProps={{ sx: { width: DRAWER_WIDTH, borderRight: 1, borderColor: "divider", bgcolor: "background.paper", color: "text.primary" } }}
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          width: { xs: "100%", md: `calc(100% - ${DRAWER_WIDTH}px)` },
          p: { xs: 2, sm: 3, md: 4 },
          pt: { xs: "80px", sm: "88px", md: 4 },
          bgcolor: "background.default"
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
