import express from "express";
import { Payment } from "../models/Payment.js";
import User from "../models/User.js";
import Property from "../models/Property.js";
import Notice from "../models/Notice.js";
import Tenant from "../models/Tenant.js";
import Maintenance from "../models/MaintenanceRequest.js";
import Unit from "../models/Unit.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// 🛠️ Helper: get property IDs managed by this caretaker
async function getCaretakerPropertyIds(userId) {
  const caretaker = await User.findById(userId).select("propertyIds property");
  const configuredPropertyIds = caretaker?.propertyIds?.length
    ? caretaker.propertyIds
    : [caretaker?.property].filter(Boolean);
  const props = await Property.find({
    $or: [{ caretaker: userId }, { _id: { $in: configuredPropertyIds } }]
  }).select("_id");
  return props.map(p => p._id.toString());
}

// 📊 Dashboard stats
router.get("/stats", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    if (month !== "ALL" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ error: "month must use YYYY-MM format or be ALL" });
    }
    const propertyIds = await getCaretakerPropertyIds(req.user._id);

    const totalTenants = await User.countDocuments({
      role: { $in: ["tenant", "TENANT"] },
      property: { $in: propertyIds }
    });

    const totalProperties = propertyIds.length;

    const paymentFilter = { property: { $in: propertyIds }, status: "completed" };
    if (month !== "ALL") paymentFilter.month = month;

    const totalPayments = await Payment.countDocuments(paymentFilter);

    const result = await Payment.aggregate([
      { $match: paymentFilter },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalAmountCollected = result[0]?.total || 0;

    res.json({ totalTenants, totalProperties, totalPayments, totalAmountCollected });
  } catch (error) {
    res.status(500).json({ error: "Error fetching dashboard stats" });
  }
});

// 💳 Payments
router.get("/payments", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    if (month !== "ALL" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ error: "month must use YYYY-MM format or be ALL" });
    }
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const filter = { property: { $in: propertyIds } };
    if (month !== "ALL") filter.month = month;

    const payments = await Payment.find(filter)
      .populate("tenant property unit")
      .sort({ createdAt: -1 });

    res.json(payments);
  } catch (error) {
    res.status(500).json({ error: "Error fetching payments" });
  }
});

// 🏘️ Properties
router.get("/properties", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const properties = await Property.find({ caretaker: req.user._id });
    res.json(properties);
  } catch (error) {
    res.status(500).json({ error: "Error fetching properties" });
  }
});

// 📥 Tenants
router.get("/tenants", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const tenants = await Tenant.find({ propertyId: { $in: propertyIds } })
      .populate("unitId", "number")
      .populate("propertyId", "name")
      .select("name email phone unitId propertyId user")
      .sort({ name: 1 });

    res.json(tenants);
  } catch (error) {
    res.status(500).json({ error: "Error fetching tenants" });
  }
});

router.patch("/tenants/:id", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const tenant = await Tenant.findById(req.params.id);

    if (!tenant || !propertyIds.includes(tenant.propertyId.toString())) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    Object.assign(tenant, req.body);
    await tenant.save();

    res.json(tenant);
  } catch (error) {
    res.status(500).json({ error: "Error updating tenant" });
  }
});

router.delete("/tenants/:id", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const tenant = await Tenant.findById(req.params.id);

    if (!tenant || !propertyIds.includes(tenant.propertyId.toString())) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    await tenant.remove();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Error deleting tenant" });
  }
});

// 📣 Notices
router.post("/notices", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  const { content, propertyId } = req.body;
  if (!content || !propertyId) return res.status(400).json({ error: "Content and property required" });

  const property = await Property.findOne({ _id: propertyId, caretaker: req.user._id });
  if (!property) return res.status(403).json({ error: "Invalid property access" });

  try {
    const notice = await Notice.create({
      content,
      property: propertyId,
      sender: req.user._id,
      senderRole: "caretaker",
      createdAt: new Date()
    });
    res.json(notice);
  } catch (error) {
    res.status(500).json({ error: "Error sending notice" });
  }
});

router.get("/notices", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const notices = await Notice.find({ property: { $in: propertyIds } })
      .populate("sender property")
      .sort({ createdAt: -1 });

    res.json(notices);
  } catch (error) {
    res.status(500).json({ error: "Error fetching notices" });
  }
});

// 📦 Vacate notices
router.get("/vacate-notices", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const tenants = await Tenant.find({ propertyId: { $in: propertyIds } })
      .populate("unitId", "number")
      .populate("propertyId", "name")
      .select("name vacateNotice unitId propertyId")
      .sort({ "vacateNotice.moveOutDate": -1 });

    const notices = tenants
      .filter(t => t.vacateNotice?.content && t.vacateNotice?.moveOutDate)
      .map(t => ({
        tenantId: t._id,
        name: t.name,
        unit: t.unitId,
        property: t.propertyId,
        vacateNotice: t.vacateNotice
      }));

    res.json(notices);
  } catch (error) {
    res.status(500).json({ error: "Error fetching vacate notices" });
  }
});

// 🛠️ Maintenance
router.post("/maintenance-requests", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  const { tenantId, propertyId, unitId, description } = req.body;
  if (!tenantId || !propertyId || !unitId || !description?.trim()) {
    return res.status(400).json({ error: "Tenant, property, unit, and description are required" });
  }

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    if (!propertyIds.includes(String(propertyId))) {
      return res.status(403).json({ error: "Maintenance request outside assigned properties" });
    }

    const unit = await Unit.findOne({ _id: unitId, property: propertyId });
    if (!unit) return res.status(400).json({ error: "Unit does not belong to the selected property" });

    const tenant = await Tenant.findOne({ user: tenantId, propertyId, unitId });
    if (!tenant) return res.status(400).json({ error: "Tenant is not assigned to the selected unit" });

    const request = await Maintenance.create({
      tenant: tenantId,
      unit: unitId,
      property: propertyId,
      organizationId: req.user.organizationId,
      description: description.trim()
    });

    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: "Error logging maintenance request" });
  }
});

router.get("/maintenance-requests", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const propertyIds = await getCaretakerPropertyIds(req.user._id);
    const requests = await Maintenance.find({ property: { $in: propertyIds } })
      .populate("tenant", "name email phone")
      .populate("unit", "number")
      .populate("property", "name")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: "Error fetching maintenance requests" });
  }
});

router.patch("/maintenance-requests/:id", authenticate, async (req, res) => {
  if (!["caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const request = await Maintenance.findById(req.params.id);
    const propertyIds = await getCaretakerPropertyIds(req.user._id);

    if (!request || !propertyIds.includes(request.property.toString())) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    request.status = "completed";
    request.resolvedBy = req.user._id;
    request.resolvedAt = new Date();
    await request.save();

        res.json({ success: true });
  } catch (error) {
    console.error("Caretaker maintenance update error:", error.message);
    res.status(500).json({ error: "Failed to update maintenance request" });
  }
});
router.get("/properties", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const properties = await Property.find().select("_id name");
    res.json(properties);
  } catch (error) {
    res.status(500).json({ error: "Error fetching properties" });
  }
});
router.get("/units", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN", "caretaker", "CARETAKER"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const { property } = req.query;
    let query = property ? { property } : {};
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      const propertyIds = await getCaretakerPropertyIds(req.user._id);
      query.property = property ? property : { $in: propertyIds };
    }
    const units = await Unit.find(query).select("_id number type");
    res.json(units);
  } catch (error) {
    res.status(500).json({ error: "Error fetching units" });
  }
});
export default router;