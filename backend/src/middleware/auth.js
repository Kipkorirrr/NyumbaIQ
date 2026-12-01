import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Organization from "../models/Organization.js";
import { normalizeRole, runAsSystem, runWithTenantScope } from "../utils/tenantScope.js";

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) return res.status(401).json({ message: "No token" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await runAsSystem(async () => await User.findById(decoded.id));
    if (!user) return res.status(401).json({ message: "User not found" });
    if (!user.isActive) return res.status(401).json({ message: "User is inactive" });
    if (normalizeRole(user.role) !== "SUPER_ADMIN" && user.organizationId) {
      const organization = await runAsSystem(async () => await Organization.findById(user.organizationId));
      if (!organization || organization.status === "SUSPENDED") {
        return res.status(403).json({ message: "Organization is inactive" });
      }
    }
    user.role = normalizeRole(user.role);
    req.user = user;
    req.organizationId = user.organizationId;
    runWithTenantScope({
      role: user.role,
      organizationId: user.organizationId ? String(user.organizationId) : null,
      userId: String(user._id)
    }, next);
  } catch (err) {
    return res.status(401).json({ message: "Invalid token" });
  }
};