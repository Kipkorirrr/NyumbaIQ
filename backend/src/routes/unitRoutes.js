import express from "express";
import Unit from "../models/Unit.js";

const router = express.Router();

// Get all units
router.get("/", async (req, res) => {
  try {
    const units = await Unit.find().populate('property');
    res.json(units);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new unit
router.post("/", async (req, res) => {
  try {
    const unit = new Unit(req.body);
    await unit.save();
    res.status(201).json(unit);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get a unit by ID
router.get("/:id", async (req, res) => {
  try {
    const unit = await Unit.findById(req.params.id).populate('property');
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json(unit);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a unit by ID
router.put("/:id", async (req, res) => {
  try {
    const unit = await Unit.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json(unit);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a unit by ID
router.delete("/:id", async (req, res) => {
  try {
    const unit = await Unit.findByIdAndDelete(req.params.id);
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json({ message: "Unit deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Allocate a tenant to a unit and mark as occupied
router.put("/:id/allocate", async (req, res) => {
  try {
    const { tenantId } = req.body; // Expect tenantId in the request body
    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { tenant: tenantId, isOccupied: true, updatedAt: new Date() },
      { new: true }
    );
    if (!unit) return res.status(404).json({ error: "Unit not found" });
    res.json({ message: "Tenant allocated and unit marked as occupied", unit });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;