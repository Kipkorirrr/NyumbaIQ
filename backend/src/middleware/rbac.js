import { normalizeRole } from "../utils/tenantScope.js";

const permissionsByRole = {
  SUPER_ADMIN: new Set(["platform:*"]),
  ORG_OWNER: new Set(["organization:*", "tenant:*", "property:*", "payment:*", "maintenance:*", "expense:*", "receipt:*", "notice:*", "unit:*"]),
  CARETAKER: new Set([
    "property:read",
    "tenant:read",
    "tenant:create",
    "maintenance:read",
    "maintenance:create",
    "maintenance:resolve",
    "expense:read",
    "expense:create",
    "notice:read",
    "notice:create"
  ]),
  TENANT: new Set([
    "tenant:self",
    "unit:self",
    "payment:create",
    "payment:read:self",
    "receipt:read:self",
    "maintenance:self",
    "notice:self"
  ])
};

export const hasPermission = (user, permission) => {
  const role = normalizeRole(user?.role);
  if (role === "SUPER_ADMIN") return true;
  if (role === "ORG_OWNER") return permissionsByRole[role].has(permission) ||
    permissionsByRole[role].has(`${permission.split(":")[0]}:*`) ||
    permission.startsWith("organization:");

  const permissions = permissionsByRole[role];
  if (!permissions) return false;
  if (permissions.has(permission)) return true;
  return permissions.has(`${permission.split(":")[0]}:*`);
};

export const requirePermission = (...permissions) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Authentication required" });

  const allowed = permissions.every((permission) => hasPermission(req.user, permission));
  if (!allowed) {
    return res.status(403).json({ message: "Forbidden for this role" });
  }
  next();
};

export const getCaretakerPropertyIds = (user) => {
  if (Array.isArray(user.propertyIds) && user.propertyIds.length) {
    return user.propertyIds.map(String);
  }
  if (user.property) return [String(user.property)];
  return [];
};

export const assertCaretakerProperty = (user, propertyId) => {
  if (normalizeRole(user.role) !== "CARETAKER") return true;
  return getCaretakerPropertyIds(user).includes(String(propertyId));
};
