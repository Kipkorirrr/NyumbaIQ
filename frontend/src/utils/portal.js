export function normalizePortalRole(role) {
  const roleKey = String(role || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (["SUPER_ADMIN", "SUPERADMIN"].includes(roleKey)) return "SUPER_ADMIN";
  if (["ORG_OWNER", "LANDLORD", "ADMIN"].includes(roleKey)) return "ORG_OWNER";
  if (roleKey === "CARETAKER" || roleKey === "TENANT") return roleKey;
  return roleKey;
}

export function getPortalPath(role) {
  const normalizedRole = normalizePortalRole(role);
  if (normalizedRole === "SUPER_ADMIN") return "/portal/admin";
  if (normalizedRole === "ORG_OWNER") return "/portal/landlord";
  if (normalizedRole === "CARETAKER") return "/portal/caretaker";
  if (normalizedRole === "TENANT") return "/portal/tenant";
  return null;
}

export function hasActiveSession(token) {
  if (!token) return false;
  try {
    const encodedPayload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(window.atob(encodedPayload.padEnd(Math.ceil(encodedPayload.length / 4) * 4, "=")));
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}
