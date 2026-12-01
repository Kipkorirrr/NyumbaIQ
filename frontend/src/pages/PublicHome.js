import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Select,
  Stack,
  TextField,
  Toolbar,
  Typography
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import ApartmentRoundedIcon from "@mui/icons-material/ApartmentRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { Link } from "react-router-dom";
import { API_BASE_URL, API_ORIGIN } from "../api";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../context/ThemeContext";
import { getPortalPath, hasActiveSession } from "../utils/portal";

const QUICK_CITIES = ["Kutus", "Kerugoya", "Nairobi", "Sagana", "Embu", "Nanyuki"];
const UNIT_TYPES = ["All", "Bedsitter", "1-Bed", "2-Bed", "3-Bed"];

function mediaUrl(value) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_ORIGIN}${value.startsWith("/") ? "" : "/"}${value}`;
}

function unitType(bedrooms) {
  if (Number(bedrooms) === 0) return "Bedsitter";
  return `${bedrooms}-Bed`;
}

function formatRent(amount) {
  return amount == null ? "Ask for rent" : `KES ${Number(amount).toLocaleString()}`;
}

function PropertyImage({ property }) {
  const [failed, setFailed] = useState(false);
  const source = mediaUrl(property.coverImage || property.gallery?.[0]);
  return (
    <Box
      sx={{
        width: "100%",
        aspectRatio: "16 / 10",
        position: "relative",
        overflow: "hidden",
        background: theme => `linear-gradient(135deg, ${theme.palette.background.default}, ${theme.palette.background.paper} 55%, ${theme.palette.primary.dark})`,
        display: "grid",
        placeItems: "center"
      }}
    >
      {source && !failed ? (
        <Box
          component="img"
          src={source}
          alt={property.name}
          onError={() => setFailed(true)}
          sx={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", inset: 0 }}
        />
      ) : (
        <ApartmentRoundedIcon sx={theme => ({ color: alpha(theme.palette.common.white, 0.55), fontSize: 64 })} />
      )}
      {property.verifiedOwner && (
        <Chip
          icon={<VerifiedRoundedIcon />}
          label="Verified owner"
          size="small"
          sx={{
            position: "absolute",
            top: 14,
            left: 14,
            bgcolor: theme => alpha(theme.palette.common.white, 0.94),
            color: "primary.dark",
            fontWeight: 700,
            "& .MuiChip-icon": { color: "primary.dark" }
          }}
        />
      )}
    </Box>
  );
}

function PublicNav({ portalTarget, mode, toggleMode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const nav = [
    { label: "Explore Properties", href: "#explore" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "For Landlords", href: "#for-landlords" }
  ];
  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{ bgcolor: "background.paper", color: "text.primary", borderBottom: 1, borderColor: "divider" }}
    >
      <Toolbar sx={{ minHeight: 76, width: "100%", maxWidth: 1320, mx: "auto", px: { xs: 2, md: 4 } }}>
        <Stack direction="row" alignItems="center" spacing={1.2} sx={{ flexGrow: 1 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: "primary.main", color: "primary.contrastText", fontWeight: 900 }}>N</Avatar>
          <Typography component={Link} to="/" sx={{ color: "inherit", textDecoration: "none", fontSize: 21, fontWeight: 850, letterSpacing: "-.04em" }}>
            NyumbaIQ
          </Typography>
        </Stack>
        <IconButton
          onClick={toggleMode}
          aria-label={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
          title={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
          sx={{ color: "text.primary", ml: { xs: "auto", md: 0 }, mr: { xs: 1, md: 0 } }}
        >
          {mode === "light" ? <Brightness4Icon /> : <Brightness7Icon />}
        </IconButton>
        <Stack direction="row" spacing={3} alignItems="center" sx={{ display: { xs: "none", md: "flex" } }}>
          {nav.map(item => (
            <MuiLink key={item.label} href={item.href} underline="none" sx={{ color: "text.secondary", fontWeight: 600, "&:hover": { color: "primary.main" } }}>
              {item.label}
            </MuiLink>
          ))}
          <Button component={Link} to={portalTarget} variant="contained" endIcon={<ArrowForwardRoundedIcon />} sx={{ borderRadius: 2.5, px: 2.5 }}>
            Go to Portal
          </Button>
        </Stack>
        <IconButton onClick={() => setDrawerOpen(true)} sx={{ display: { xs: "inline-flex", md: "none" }, color: "text.primary" }} aria-label="Open navigation">
          <MenuRoundedIcon />
        </IconButton>
      </Toolbar>
      <Drawer anchor="right" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Stack spacing={2} sx={{ width: 280, p: 3 }}>
          <Typography fontWeight={850} variant="h6">NyumbaIQ</Typography>
          {nav.map(item => (
            <MuiLink key={item.label} href={item.href} underline="none" color="text.primary" onClick={() => setDrawerOpen(false)}>
              {item.label}
            </MuiLink>
          ))}
          <Button component={Link} to={portalTarget} variant="contained" onClick={() => setDrawerOpen(false)}>Go to Portal</Button>
        </Stack>
      </Drawer>
    </AppBar>
  );
}

export default function PublicHome() {
  const theme = useTheme();
  const { mode, toggleMode } = useAppTheme();
  const { user, token } = useAuth();
  const activePortal = hasActiveSession(token) ? getPortalPath(user?.role) : null;
  const portalTarget = activePortal || "/login";
  const markerIcon = useMemo(() => L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;background:${theme.palette.primary.main};border:3px solid ${theme.palette.background.paper};border-radius:50%;box-shadow:0 2px 12px ${alpha(theme.palette.common.black, 0.35)}"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  }), [theme]);
  const [cities, setCities] = useState(QUICK_CITIES);
  const [city, setCity] = useState("");
  const [type, setType] = useState("All");
  const [maxRent, setMaxRent] = useState("");
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mapView, setMapView] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [inquiry, setInquiry] = useState({ name: "", email: "", phone: "", requestType: "VIEWING", preferredDate: "", message: "" });
  const [inquiryStatus, setInquiryStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/public/cities`)
      .then(response => {
        if (!active) return;
        const fromApi = response.data.cities || [];
        setCities([...new Set([...fromApi, ...QUICK_CITIES])].sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => {
        if (active) setCities(QUICK_CITIES);
      });
    return () => { active = false; };
  }, []);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const params = {};
      if (city) params.city = city;
      if (type !== "All") params.unitType = type;
      if (maxRent) params.maxRent = maxRent;
      const response = await axios.get(`${API_BASE_URL}/public/properties`, { params });
      setProperties(response.data.properties || []);
    } catch (error) {
      setLoadError(error.response?.data?.error || "Property listings are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, [city, type, maxRent]);

  useEffect(() => { loadProperties(); }, [loadProperties]);

  const mapProperties = useMemo(() => properties.filter(property =>
    Number.isFinite(Number(property.location?.latitude)) &&
    Number.isFinite(Number(property.location?.longitude))
  ), [properties]);
  const mapCenter = mapProperties.length
    ? [Number(mapProperties[0].location.latitude), Number(mapProperties[0].location.longitude)]
    : [-0.5, 37.2];
  const images = selectedProperty
    ? [selectedProperty.coverImage, ...(selectedProperty.gallery || [])].filter(Boolean)
    : [];
  const selectedUnitData = selectedProperty?.units?.find(unit => String(unit.id) === String(selectedUnit));
  const whatsappMessage = encodeURIComponent(`Hello, I am interested in ${selectedProperty?.name || "this property"}${selectedUnitData ? `, unit ${selectedUnitData.number}` : ""}.`);
  const whatsappHref = `https://wa.me/${String(selectedProperty?.whatsappNumber || "").replace(/\D/g, "")}?text=${whatsappMessage}`;
  const whatsappTarget = selectedProperty?.whatsappNumber
    ? whatsappHref
    : `https://wa.me/?text=${whatsappMessage}`;

  const openProperty = property => {
    setSelectedProperty(property);
    setSelectedUnit(property.units?.[0] ? String(property.units[0].id) : "");
    setGalleryIndex(0);
    setInquiryStatus(null);
  };

  const submitInquiry = async event => {
    event.preventDefault();
    if (!selectedProperty || !selectedUnit) return;
    setSubmitting(true);
    setInquiryStatus(null);
    try {
      await axios.post(`${API_BASE_URL}/public/inquiries`, {
        ...inquiry,
        propertyId: selectedProperty._id,
        unitId: selectedUnit
      });
      setInquiryStatus({ severity: "success", text: "Thanks! Your inquiry has been sent to the property team." });
      setInquiry({ name: "", email: "", phone: "", requestType: "VIEWING", preferredDate: "", message: "" });
    } catch (error) {
      setInquiryStatus({
        severity: "error",
        text: error.response?.data?.error || "We could not submit your inquiry. Please try again."
      });
    } finally {
      setSubmitting(false);
    }
  };

  const searchListings = () => document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" });

  return (
    <Box sx={{ bgcolor: "background.default", color: "text.primary", minHeight: "100vh" }}>
      <PublicNav portalTarget={portalTarget} mode={mode} toggleMode={toggleMode} />
      <Box
        component="section"
        sx={{
          position: "relative",
          overflow: "hidden",
          color: "common.white",
          background: "radial-gradient(ellipse at 82% 24%, rgba(16,131,96,.37), transparent 34%), linear-gradient(118deg, #0b1519 0%, #142429 58%, #102d26 100%)"
        }}
      >
        <Container maxWidth="lg" sx={{ py: { xs: 8, md: 12 }, position: "relative", zIndex: 1 }}>
          <Grid container spacing={6} alignItems="center">
            <Grid size={{ xs: 12, md: 7 }}>
              <Chip label="PROPERTY INTELLIGENCE, REIMAGINED" sx={{ mb: 3, bgcolor: theme => alpha(theme.palette.primary.light, 0.13), color: "primary.light", fontWeight: 800, letterSpacing: ".08em" }} />
              <Typography variant="h1" sx={{ maxWidth: 760, fontSize: { xs: 43, sm: 58, md: 72 }, lineHeight: 1.04, fontWeight: 850, letterSpacing: "-.055em" }}>
                Find a place to call <Box component="span" sx={{ color: "primary.light" }}>home.</Box>
              </Typography>
              <Typography sx={{ mt: 2.5, maxWidth: 630, color: theme => alpha(theme.palette.common.white, 0.72), fontSize: { xs: 17, md: 20 }, lineHeight: 1.7 }}>
                AI-powered residential property intelligence, verified vacant rentals, and simple M-Pesa billing — all built for Kenya.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4, maxWidth: 640 }}>
                <FormControl fullWidth sx={{ bgcolor: "background.paper", borderRadius: 2 }}>
                  <InputLabel id="hero-city-label">Choose a town</InputLabel>
                  <Select
                    labelId="hero-city-label"
                    value={city}
                    label="Choose a town"
                    onChange={event => setCity(event.target.value)}
                    startAdornment={<InputAdornment position="start"><LocationOnRoundedIcon color="action" /></InputAdornment>}
                  >
                    <MenuItem value="">All towns</MenuItem>
                    {cities.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}
                  </Select>
                </FormControl>
                <Button onClick={searchListings} variant="contained" size="large" startIcon={<SearchRoundedIcon />} sx={{ px: 3.5, borderRadius: 2, whiteSpace: "nowrap" }}>
                  Find a home
                </Button>
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2.2 }}>
                {QUICK_CITIES.slice(0, 4).map(name => (
                  <Chip key={name} label={name} onClick={() => { setCity(name); searchListings(); }} variant="outlined" sx={{ color: theme => alpha(theme.palette.common.white, 0.8), borderColor: theme => alpha(theme.palette.common.white, 0.3), cursor: "pointer" }} />
                ))}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Box sx={{ p: { xs: 2.5, md: 3 }, border: theme => `1px solid ${alpha(theme.palette.common.white, 0.16)}`, borderRadius: 4, bgcolor: theme => alpha(theme.palette.common.white, 0.06), backdropFilter: "blur(12px)" }}>
                <Typography variant="overline" sx={{ color: "primary.light", fontWeight: 800, letterSpacing: ".14em" }}>ONE PLATFORM. BETTER RENTING.</Typography>
                <Stack spacing={2.2} sx={{ mt: 2 }}>
                  {[
                    ["01", "Discover verified homes", "Browse real vacancies with clear pricing and location."],
                    ["02", "Book with confidence", "Connect directly with property teams, without an account."],
                    ["03", "Manage with intelligence", "Owners get modern operations and M-Pesa-ready billing."]
                  ].map(([number, title, description]) => (
                    <Stack key={number} direction="row" spacing={2}>
                      <Avatar sx={{ bgcolor: theme => alpha(theme.palette.primary.light, 0.15), color: "primary.light", fontWeight: 800 }}>{number}</Avatar>
                      <Box>
                        <Typography fontWeight={750}>{title}</Typography>
                        <Typography variant="body2" sx={{ mt: .35, color: theme => alpha(theme.palette.common.white, 0.64) }}>{description}</Typography>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              </Box>
            </Grid>
          </Grid>
        </Container>
      </Box>

      <Container id="explore" maxWidth="lg" sx={{ py: { xs: 6, md: 8 }, scrollMarginTop: 88 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={3} justifyContent="space-between" alignItems={{ md: "end" }} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="overline" sx={{ color: "primary.dark", fontWeight: 850, letterSpacing: ".12em" }}>THE RIGHT PLACE, THE RIGHT TOWN</Typography>
            <Typography variant="h2" sx={{ mt: .5, fontSize: { xs: 32, md: 43 }, fontWeight: 820, letterSpacing: "-.045em" }}>Explore homes across Kenya</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>Find verified vacant rentals by town, unit type, and monthly budget.</Typography>
          </Box>
          <Button variant={mapView ? "contained" : "outlined"} onClick={() => setMapView(value => !value)} sx={{ alignSelf: { xs: "start", md: "auto" } }}>
            {mapView ? "Show property cards" : "View on map"}
          </Button>
        </Stack>

        <Box sx={{ p: { xs: 2, sm: 2.5 }, mb: 3, border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper" }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
            {QUICK_CITIES.map(name => (
              <Chip
                key={name}
                label={name}
                onClick={() => setCity(current => current === name ? "" : name)}
                color={city === name ? "success" : "default"}
                variant={city === name ? "filled" : "outlined"}
                sx={{ fontWeight: 650 }}
              />
            ))}
          </Stack>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <FormControl size="small" sx={{ minWidth: { sm: 210 }, bgcolor: "background.paper" }}>
              <InputLabel id="city-filter-label">City / Town</InputLabel>
              <Select labelId="city-filter-label" value={city} label="City / Town" onChange={event => setCity(event.target.value)}>
                <MenuItem value="">All towns</MenuItem>
                {cities.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: { sm: 170 }, bgcolor: "background.paper" }}>
              <InputLabel id="type-filter-label">Unit type</InputLabel>
              <Select labelId="type-filter-label" value={type} label="Unit type" onChange={event => setType(event.target.value)}>
                {UNIT_TYPES.map(name => <MenuItem key={name} value={name}>{name}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="number"
              label="Max monthly rent"
              value={maxRent}
              onChange={event => setMaxRent(event.target.value)}
              sx={{ minWidth: { sm: 220 }, bgcolor: "background.paper" }}
              InputProps={{ startAdornment: <InputAdornment position="start">KES</InputAdornment> }}
            />
            <Button variant="contained" onClick={loadProperties} sx={{ px: 3 }}>Search homes</Button>
          </Stack>
        </Box>

        {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
        {loading ? (
          <Box sx={{ minHeight: 260, display: "grid", placeItems: "center" }}><CircularProgress color="success" /></Box>
        ) : mapView ? (
          <Box sx={{ height: { xs: 420, md: 570 }, borderRadius: 3, overflow: "hidden", border: 1, borderColor: "divider" }}>
            <MapContainer key={`${city}-${mapProperties.length}`} center={mapCenter} zoom={8} style={{ width: "100%", height: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {mapProperties.map(property => (
                <Marker key={property._id} position={[Number(property.location.latitude), Number(property.location.longitude)]} icon={markerIcon}>
                  <Popup>
                    <strong>{property.name}</strong><br />
                    {property.city || property.address}<br />
                    {property.vacantUnitCount} vacant homes
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
            {!mapProperties.length && (
              <Alert severity="info" sx={{ position: "absolute", zIndex: 500, bottom: 20, left: 20 }}>
                Listings without coordinates are not shown on the map yet.
              </Alert>
            )}
          </Box>
        ) : properties.length ? (
          <Grid container spacing={2.5}>
            {properties.map(property => {
              const startingRent = property.units.reduce((minimum, unit) =>
                unit.rent == null ? minimum : Math.min(minimum, Number(unit.rent)), Infinity);
              const types = [...new Set(property.units.map(unit => unitType(unit.bedrooms)))];
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={property._id}>
                  <Card sx={theme => ({
                    height: "100%",
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 3,
                    overflow: "hidden",
                    boxShadow: theme.palette.mode === "dark" ? "none" : "0 8px 26px rgba(23,43,35,.07)",
                    transition: "transform .2s, box-shadow .2s, border-color .2s",
                    "&:hover": {
                      transform: "translateY(-4px)",
                      borderColor: "primary.main",
                      boxShadow: theme.palette.mode === "dark" ? `0 8px 24px ${alpha(theme.palette.common.black, 0.35)}` : "0 16px 36px rgba(23,43,35,.13)"
                    }
                  })}>
                    <PropertyImage property={property} />
                    <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                        <Box>
                          <Typography variant="h6" fontWeight={800}>{property.name}</Typography>
                          <Stack direction="row" spacing={.5} alignItems="center" sx={{ mt: .4 }}>
                            <LocationOnRoundedIcon sx={{ fontSize: 17, color: "primary.main" }} />
                            <Typography variant="body2" color="text.secondary">{[property.city, property.address].filter(Boolean).join(" · ") || "Kenya"}</Typography>
                          </Stack>
                        </Box>
                        {property.verifiedOwner
                          ? <VerifiedRoundedIcon sx={{ color: "primary.main" }} titleAccess="Verified owner" />
                          : <Chip size="small" variant="outlined" label="Owner listed" />}
                      </Stack>
                      <Divider sx={{ my: 2 }} />
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="body2" color="text.secondary">From</Typography>
                          <Typography variant="h6" fontWeight={850} color="primary.main">{formatRent(Number.isFinite(startingRent) ? startingRent : null)}<Typography component="span" variant="caption" color="text.secondary"> / month</Typography></Typography>
                        </Box>
                        <Box textAlign="right">
                          <Chip size="small" color="success" label={`${property.vacantUnitCount} vacant`} sx={{ fontWeight: 700 }} />
                          <Typography variant="caption" color="text.secondary">{types.join(" · ")}</Typography>
                        </Box>
                      </Stack>
                      <Button fullWidth variant="outlined" onClick={() => openProperty(property)} endIcon={<ArrowForwardRoundedIcon />} sx={{ mt: 2.2, borderColor: "divider", color: "primary.main" }}>
                        View property
                      </Button>
                    </CardContent>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        ) : (
          <Box sx={{ textAlign: "center", py: 8, px: 2, borderRadius: 3, bgcolor: "background.paper" }}>
            <ApartmentRoundedIcon sx={{ fontSize: 48, color: "text.secondary" }} />
            <Typography variant="h6" fontWeight={750} sx={{ mt: 1 }}>No matching homes just yet</Typography>
            <Typography color="text.secondary" sx={{ mt: .5 }}>Try another town or increase your monthly rent limit.</Typography>
          </Box>
        )}
      </Container>

      <Box id="how-it-works" sx={{ bgcolor: "background.paper", py: { xs: 6, md: 8 }, scrollMarginTop: 88 }}>
        <Container maxWidth="lg">
          <Typography variant="overline" sx={{ color: "primary.dark", fontWeight: 850, letterSpacing: ".12em" }}>A BETTER WAY TO RENT</Typography>
          <Typography variant="h2" sx={{ mt: .5, mb: 4, fontSize: { xs: 32, md: 42 }, fontWeight: 820, letterSpacing: "-.04em" }}>From search to settled, simply.</Typography>
          <Grid container spacing={3}>
            {[
              ["01", "Choose your town", "Search real, available rentals by location, room type, and budget."],
              ["02", "Connect directly", "Book a viewing or ask a question without creating an account."],
              ["03", "Move in with clarity", "Enjoy transparent rent details and convenient digital payments."]
            ].map(([number, title, text]) => (
              <Grid size={{ xs: 12, md: 4 }} key={number}>
                <Box sx={{ p: 3, height: "100%", border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.default" }}>
                  <Typography sx={{ color: "primary.main", fontWeight: 900, fontSize: 14 }}>{number}</Typography>
                  <Typography variant="h6" fontWeight={800} sx={{ mt: 1 }}>{title}</Typography>
                  <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 1.7 }}>{text}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      <Box id="for-landlords" sx={{ py: { xs: 6, md: 8 }, bgcolor: "action.hover", scrollMarginTop: 88 }}>
        <Container maxWidth="lg">
          <Grid container spacing={4} alignItems="center">
            <Grid size={{ xs: 12, md: 8 }}>
              <Typography variant="overline" sx={{ color: "primary.dark", fontWeight: 850, letterSpacing: ".12em" }}>FOR PROPERTY OWNERS</Typography>
              <Typography variant="h2" sx={{ mt: .5, fontSize: { xs: 32, md: 42 }, fontWeight: 820, letterSpacing: "-.04em" }}>Your portfolio deserves better tools.</Typography>
              <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 650, lineHeight: 1.75 }}>
                Bring property operations, tenant communication, maintenance intelligence, and M-Pesa-ready rent collection into one clear workspace.
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Button component={Link} to="/register-landlord" variant="contained" size="large" endIcon={<ArrowForwardRoundedIcon />} sx={{ px: 3 }}>
                Register your portfolio
              </Button>
            </Grid>
          </Grid>
        </Container>
      </Box>

      <Box component="footer" sx={{ bgcolor: "background.paper", color: "text.secondary", py: 3, borderTop: 1, borderColor: "divider" }}>
        <Container maxWidth="lg">
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" spacing={1}>
            <Typography fontWeight={800} color="text.primary">NyumbaIQ</Typography>
            <Typography variant="body2">Smarter property living, built for Kenya.</Typography>
            <Typography variant="body2">© {new Date().getFullYear()} NyumbaIQ</Typography>
          </Stack>
        </Container>
      </Box>

      <Dialog
        open={Boolean(selectedProperty)}
        onClose={() => setSelectedProperty(null)}
        fullWidth
        maxWidth="md"
        sx={{ "& .MuiDialog-paper": { m: { xs: 1, sm: 2 }, width: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }, borderRadius: { xs: 2, sm: 3 } } }}
      >
        {selectedProperty && (
          <>
            <DialogTitle component="div" sx={{ p: { xs: 2, sm: 2.5 }, pt: 2, pr: { xs: 7, sm: 8 } }}>
              <Typography variant="h5" fontWeight={850}>{selectedProperty.name}</Typography>
              <Typography variant="body2" color="text.secondary">{[selectedProperty.city, selectedProperty.address].filter(Boolean).join(" · ")}</Typography>
              <IconButton onClick={() => setSelectedProperty(null)} sx={{ position: "absolute", right: 12, top: 12 }} aria-label="Close property details"><CloseRoundedIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers sx={{ p: { xs: 2, sm: 2.5 }, pt: 2 }}>
              {images.length > 0 && (
                <Box sx={{ position: "relative", height: { xs: 220, md: 360 }, mb: 2, overflow: "hidden", borderRadius: 2, bgcolor: "background.paper" }}>
                  <Box component="img" src={mediaUrl(images[galleryIndex])} alt={`${selectedProperty.name} gallery ${galleryIndex + 1}`} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {images.length > 1 && (
                    <Stack direction="row" spacing={1} sx={{ position: "absolute", bottom: 12, left: 12 }}>
                      {images.map((image, index) => (
                        <Box key={image} component="button" onClick={() => setGalleryIndex(index)} aria-label={`Show property photo ${index + 1}`} sx={theme => ({ width: 54, height: 42, p: 0, border: index === galleryIndex ? `2px solid ${theme.palette.primary.main}` : `2px solid ${theme.palette.background.paper}`, borderRadius: 1, overflow: "hidden", cursor: "pointer" })}>
                          <Box component="img" src={mediaUrl(image)} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Box>
              )}
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 5 }}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    {selectedProperty.verifiedOwner && <CheckCircleRoundedIcon sx={{ color: "primary.main" }} />}
                    <Typography fontWeight={750}>{selectedProperty.verifiedOwner ? "Verified property owner" : "Property owner"}</Typography>
                  </Stack>
                  <Typography color="text.secondary" sx={{ mt: 1.5, lineHeight: 1.7 }}>
                    {selectedProperty.description || "Explore available homes and contact the property team to arrange a visit."}
                  </Typography>
                  <Typography fontWeight={750} sx={{ mt: 2 }}>Vacant units</Typography>
                  <Stack spacing={1} sx={{ mt: 1 }}>
                    {selectedProperty.units.map(unit => (
                      <Box key={unit.id} sx={{ p: 1.3, border: 1, borderColor: "divider", borderRadius: 2 }}>
                        <Typography fontWeight={700}>Unit {unit.number} · {unitType(unit.bedrooms)}</Typography>
                        <Typography variant="body2" color="text.secondary">{formatRent(unit.rent)} / month{unit.bathrooms ? ` · ${unit.bathrooms} bath` : ""}</Typography>
                      </Box>
                    ))}
                  </Stack>
                  <Button component="a" href={whatsappTarget} target="_blank" rel="noreferrer" variant="outlined" startIcon={<WhatsAppIcon />} color="success" sx={{ mt: 2 }}>
                    Message on WhatsApp
                  </Button>
                </Grid>
                <Grid size={{ xs: 12, md: 7 }}>
                  <Typography variant="h6" fontWeight={800}>Book a viewing or inquire</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>No account needed. The property team will follow up with you.</Typography>
                  {inquiryStatus && <Alert severity={inquiryStatus.severity} sx={{ mb: 2 }}>{inquiryStatus.text}</Alert>}
                  <Box component="form" onSubmit={submitInquiry}>
                    <Stack spacing={2.5}>
                      <FormControl fullWidth required>
                        <InputLabel id="inquiry-unit-label">Available unit</InputLabel>
                        <Select labelId="inquiry-unit-label" value={selectedUnit} label="Available unit" onChange={event => setSelectedUnit(event.target.value)}>
                          {selectedProperty.units.map(unit => <MenuItem key={unit.id} value={String(unit.id)}>Unit {unit.number} · {unitType(unit.bedrooms)} · {formatRent(unit.rent)}</MenuItem>)}
                        </Select>
                      </FormControl>
                      <TextField label="Full name" required value={inquiry.name} onChange={event => setInquiry({ ...inquiry, name: event.target.value })} />
                      <TextField label="Email" type="email" required value={inquiry.email} onChange={event => setInquiry({ ...inquiry, email: event.target.value })} />
                      <TextField label="M-Pesa phone" required value={inquiry.phone} onChange={event => setInquiry({ ...inquiry, phone: event.target.value })} />
                      <FormControl fullWidth>
                        <InputLabel id="inquiry-type-label">I would like to</InputLabel>
                        <Select labelId="inquiry-type-label" value={inquiry.requestType} label="I would like to" onChange={event => setInquiry({ ...inquiry, requestType: event.target.value })}>
                          <MenuItem value="VIEWING">Book a viewing</MenuItem>
                          <MenuItem value="APPLICATION">Inquire about applying</MenuItem>
                        </Select>
                      </FormControl>
                      <TextField label="Preferred date" type="date" InputLabelProps={{ shrink: true }} value={inquiry.preferredDate} onChange={event => setInquiry({ ...inquiry, preferredDate: event.target.value })} />
                      <TextField label="Message (optional)" multiline minRows={2} value={inquiry.message} onChange={event => setInquiry({ ...inquiry, message: event.target.value })} />
                      <Button type="submit" variant="contained" disabled={submitting} sx={{ py: 1.2 }}>
                        {submitting ? "Sending..." : "Send inquiry"}
                      </Button>
                    </Stack>
                  </Box>
                </Grid>
              </Grid>
            </DialogContent>
          </>
        )}
      </Dialog>
    </Box>
  );
}
