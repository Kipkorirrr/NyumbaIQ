import express from "express";
import Unit from "../models/Unit.js";
import { authenticate } from "../middleware/auth.js";
import { requirePermission, assertCaretakerProperty } from "../middleware/rbac.js";

const router = express.Router();

// Get all units
router.get("/", authenticate, requirePermission("unit:read"), async (req, res) => {
  try {
    const units = await Unit.find().populate('property');
    res.json(units);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new unit
router.post("/", authenticate, requirePermission("unit:create"), async (req, res) => {
  try {
    if (!assertCaretakerProperty(req.user, req.body.property)) {
      return res.status(403).json({ error: "Unit outside assigned properties" });
    }
    const unit = new Unit({
      ...req.body,
      organizationId: req.user.organizationId,
      status: req.body.status || (req.body.isOccupied ? "OCCUPIED" : "VACANT")
    });
    await unit.save();
    res.status(201).json(unit);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get a unit by ID
router.get("/:id", authenticate, requirePermission("unit:read"), async (req, res) => {
  try {
    const unit = await Unit.findById(req.params.id).populate('property');
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json(unit);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a unit by ID
router.put("/:id", authenticate, requirePermission("unit:update"), async (req, res) => {
  try {
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      const existing = await Unit.findById(req.params.id);
      if (!existing || !assertCaretakerProperty(req.user, existing.property)) {
        return res.status(403).json({ error: "Unit outside assigned properties" });
      }
      if (Object.keys(req.body).some((key) => ["rentAmount", "leasePeriod", "paymentStatus"].includes(key))) {
        return res.status(403).json({ error: "Caretakers cannot alter rent rates or lease terms" });
      }
    }
    const unit = await Unit.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json(unit);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a unit by ID
router.delete("/:id", authenticate, requirePermission("unit:delete"), async (req, res) => {
  try {
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      return res.status(403).json({ error: "Caretakers cannot delete units" });
    }
    const unit = await Unit.findByIdAndDelete(req.params.id);
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json({ message: "Unit deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Allocate a tenant to a unit and mark as occupied
router.put("/:id/allocate", authenticate, requirePermission("tenant:allocate"), async (req, res) => {
  try {
    if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
      return res.status(403).json({ error: "Only organization owners can allocate tenants" });
    }
    const { tenantId } = req.body; // Expect tenantId in the request body
    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { tenant: tenantId, isOccupied: true, status: "OCCUPIED", updatedAt: new Date() },
      { new: true }
    );
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json({ message: "Tenant allocated and unit marked as occupied", unit });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;