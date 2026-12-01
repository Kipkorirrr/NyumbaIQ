export const requireRole = (...roles) => (req, res, next) => {
  const normalized = (role) => {
    const aliases = { admin: "ORG_OWNER", landlord: "ORG_OWNER", caretaker: "CARETAKER", tenant: "TENANT", superadmin: "SUPER_ADMIN", super_admin: "SUPER_ADMIN" };
    return aliases[String(role || "").toLowerCase()] || role;
  };
  if (!req.user || !roles.some((role) => normalized(role) === normalized(req.user.role))) {
    return res.status(403).json({ message: "Forbidden" });
  }
  next();
};