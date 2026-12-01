import express from "express";
import { authenticate } from "../middleware/auth.js";
import Lead from "../models/Lead.js";
import Property from "../models/Property.js";
import { normalizeRole } from "../utils/tenantScope.js";

const router = express.Router();

router.get("/", authenticate, async (req, res) => {
  const role = normalizeRole(req.user.role);
  if (!["ORG_OWNER", "CARETAKER", "SUPER_ADMIN"].includes(role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const filter = {};
  if (role === "CARETAKER") {
    const propertyIds = req.user.propertyIds?.length
      ? req.user.propertyIds
      : [req.user.property].filter(Boolean);
    filter.property = { $in: propertyIds };
  }

  const leads = await Lead.find(filter)
    .populate("property", "name address")
    .populate("unit", "number bedrooms rentAmount monthlyRent")
    .sort({ createdAt: -1 });
  res.json({ leads });
});

router.patch("/:id/status", authenticate, async (req, res) => {
  const role = normalizeRole(req.user.role);
  if (!["ORG_OWNER", "CARETAKER", "SUPER_ADMIN"].includes(role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const allowedStatuses = ["NEW", "CONTACTED", "VIEWING", "CLOSED", "APPROVED", "REJECTED"];
  if (!allowedStatuses.includes(req.body.status)) {
    return res.status(400).json({ error: "Invalid lead status" });
  }

  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });

  if (role === "CARETAKER") {
    const propertyIds = req.user.propertyIds?.length
      ? req.user.propertyIds.map(String)
      : [String(req.user.property)].filter(Boolean);
    if (!propertyIds.includes(String(lead.property))) {
      return res.status(403).json({ error: "Lead outside assigned properties" });
    }
  }

  lead.status = req.body.status;
  lead.assignedTo = req.user._id;
  await lead.save();
  res.json(lead);
});

export default router;
