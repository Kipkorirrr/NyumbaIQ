import { AsyncLocalStorage } from "async_hooks";

export const tenantScopeStorage = new AsyncLocalStorage();

export const normalizeRole = (role) => {
  const aliases = {
    ADMIN: "ORG_OWNER",
    LANDLORD: "ORG_OWNER",
    ORG_OWNER: "ORG_OWNER",
    CARETAKER: "CARETAKER",
    TENANT: "TENANT",
    SUPERADMIN: "SUPER_ADMIN",
    SUPER_ADMIN: "SUPER_ADMIN"
  };
  return aliases[String(role || "").trim().toUpperCase()] || role;
};

export const runWithTenantScope = (scope, operation) => {
  return tenantScopeStorage.run(scope, operation);
};

export const runAsSystem = (operation) => {
  return tenantScopeStorage.run({ role: "SYSTEM", organizationId: null, system: true }, operation);
};

export const tenantScopeMiddleware = (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Authentication required" });

  return runWithTenantScope({
    role: normalizeRole(req.user.role),
    organizationId: req.user.organizationId ? String(req.user.organizationId) : null,
    userId: String(req.user._id)
  }, next);
};
