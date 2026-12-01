import express from "express";
import Tenant from "../models/Tenant.js";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";
import User from "../models/User.js";
import Maintenance from "../models/MaintenanceRequest.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// 📮 Submit maintenance request — tenant only
router.post("/maintenance", authenticate, async (req, res) => {
  if (!["tenant", "TENANT"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  const { description, photos } = req.body;
  if (!description || !description.trim()) {
    return res.status(400).json({ error: "Description is required." });
  }

  try {
    const tenant = await Tenant.findOne({ user: req.user._id });
    if (!tenant) return res.status(404).json({ error: "Tenant not found." });

    const request = await Maintenance.create({
      tenant: req.user._id,
      organizationId: req.user.organizationId,
      unit: tenant.unitId,
      property: tenant.propertyId,
      description,
      photos: photos || [],
      status: "pending",
      createdAt: new Date()
    });

    res.status(201).json({ message: "Request submitted.", request });
  } catch (err) {
    console.error("Submit maintenance error:", err);
    res.status(500).json({ error: "Failed to submit request." });
  }
});

// 📋 Get maintenance requests — tenant only
router.get("/maintenance", authenticate, async (req, res) => {
  if (!["tenant", "TENANT"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    const requests = await Maintenance.find({ tenant: req.user._id })
      .populate("property", "name")
      .populate("unit", "number")
      .sort({ createdAt: -1 });

    res.json({ requests });
  } catch (err) {
    console.error("Fetch maintenance error:", err);
    res.status(500).json({ error: "Failed to fetch maintenance requests." });
  }
});

// 🔽 Existing routes below...

// Create tenant — admin or caretaker only
router.post("/", authenticate, async (req, res) => {
  if (!["admin", "caretaker"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  const {
    user, name, email, phone, idNumber,
    propertyId, unitId, unitType, leasePeriod,
    rentAmount, paymentStatus
  } = req.body;

  if (!user || !email || !propertyId || !unitId) {
    return res.status(400).json({
      error: "user, email, propertyId and unitId are required"
    });
  }

  try {
    const exists = await Tenant.findOne({ email });
    if (exists) {
      return res.status(400).json({ error: "A tenant with that email already exists" });
    }

    const tenant = await Tenant.create({
      organizationId: req.user.organizationId,
      user, name, email, phone, idNumber,
      propertyId, unitId, unitType, leasePeriod,
      rentAmount, paymentStatus
    });

    await Unit.findByIdAndUpdate(unitId, {
      tenant: user,
      isOccupied: true,
      status: "OCCUPIED"
    });

    res.status(201).json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not create tenant" });
  }
});

// Submit vacate notice — tenant only
router.post("/vacate-notice", authenticate, async (req, res) => {
  if (!["tenant", "TENANT"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized access" });
  }

  try {
    const { content, moveOutDate } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: "Notice message is required." });
    }

    const tenant = await Tenant.findOne({ user: req.user._id });
    if (!tenant) {
      return res.status(404).json({ error: "Tenant profile not found." });
    }

    tenant.vacateNotice = {
      content,
      moveOutDate: moveOutDate || null,
      submittedAt: new Date()
    };

    await tenant.save();
    res.status(201).json({ message: "Vacate notice recorded successfully." });
  } catch (err) {
    console.error("Vacate Notice Error:", err);
    res.status(500).json({ error: "Error saving vacate notice." });
  }
});

// Get tenant profile for logged-in user
router.get("/me", authenticate, async (req, res) => {
  try {
    const tenant = await Tenant.findOne({ user: req.user._id })
      .populate("unitId")
      .populate("propertyId");

    if (!tenant) {
      return res.status(404).json({ error: "Tenant profile not found." });
    }

    const vacateDate = tenant.vacateNotice?.moveOutDate;
    if (vacateDate && new Date() >= new Date(vacateDate)) {
      tenant.tenancyStatus = "ENDED";
      tenant.leaseEndedAt = new Date();
      await tenant.save();
      await User.findByIdAndUpdate(req.user._id, { isActive: false });
      if (tenant.unitId) {
        await Unit.findByIdAndUpdate(tenant.unitId._id, {
          tenant: null,
          isOccupied: false,
          status: "VACANT"
        });
      }
      return res.status(410).json({ error: "Your tenancy has ended." });
    }

    tenant.lastAccessedAt = new Date();
    await tenant.save();

    const unit = tenant.unitId || {};
    const property = tenant.propertyId || {};

    res.json({
      name: tenant.name || "",
      email: tenant.email || "",
      phone: tenant.phone || "",
      idNumber: tenant.idNumber || "",
      unitNumber: unit.number || "",
      unitType: unit.unitType || "",
      leasePeriod: tenant.leasePeriod || unit.leasePeriod || "",
      rentAmount: tenant.rentAmount || unit.rentAmount || "",
      paymentStatus: tenant.paymentStatus || unit.paymentStatus || "",
      propertyName: property.name || "",
      vacateNotice: tenant.vacateNotice || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get all tenants (filtered for caretakers)
router.get("/", authenticate, async (req, res) => {
  try {
    const filter = {};
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      const properties = await Property.find({ caretaker: req.user._id });
      filter.propertyId = { $in: properties.map(p => p._id) };
    }

    const tenants = await Tenant.find(filter)
      .populate("propertyId", "name")
      .populate("unitId", "number");

    res.json({ tenants });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get single tenant by ID — admin or caretaker only
router.get("/:id", authenticate, async (req, res) => {
  if (!["admin", "caretaker"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    const tenant = await Tenant.findById(req.params.id)
      .populate("propertyId", "name")
      .populate("unitId", "number");

    if (!tenant) {
      return res.status(404).json({ error: "Tenant not found." });
    }

    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Delete tenant — admin or caretaker
router.delete("/:id", authenticate, async (req, res) => {
  if (!["admin", "caretaker", "ORG_OWNER", "CARETAKER", "SUPER_ADMIN"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    const tenant = await Tenant.findById(req.params.id);
    if (!tenant) {
      return res.status(404).json({ error: "Tenant not found." });
    }
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      const propertyIds = (req.user.propertyIds?.length ? req.user.propertyIds : [req.user.property])
        .filter(Boolean)
        .map(String);
      if (!propertyIds.includes(String(tenant.propertyId))) {
        return res.status(403).json({ error: "Tenant is outside your assigned properties." });
      }
    }

    await Unit.findByIdAndUpdate(tenant.unitId, {
      tenant: null,
      isOccupied: false,
      status: "VACANT"
    });
    await User.findByIdAndUpdate(tenant.user, { isActive: false });
    tenant.tenancyStatus = "ENDED";
    tenant.leaseEndedAt = new Date();
    await tenant.save();

    res.json({ message: "Tenancy ended and unit marked vacant." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;