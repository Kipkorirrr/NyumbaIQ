import express from "express";
import { Payment } from "../models/Payment.js";
import User from "../models/User.js";
import Property from "../models/Property.js";
import Tenant from "../models/Tenant.js";
import Maintenance from "../models/MaintenanceRequest.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// 📊 Dashboard stats
router.get("/dashboard-stats", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const { month } = req.query;

    const totalTenants     = await User.countDocuments({ role: "tenant" });
    const totalCaretakers  = await User.countDocuments({ role: "caretaker" });
    const totalProperties  = await Property.countDocuments();
    const totalPayments    = await Payment.countDocuments();

    const match = { status: "completed" };
    if (month) match.month = month;

    const amountResult = await Payment.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalAmountCollected = amountResult[0]?.total || 0;

    res.json({
      totalTenants,
      totalCaretakers,
      totalProperties,
      totalPayments,
      totalAmountCollected
    });
  } catch (error) {
    console.error("Dashboard stats error:", error.message);
    res.status(500).json({ error: "Error fetching dashboard stats" });
  }
});

// 💳 Monthly tenant payments
router.get("/tenants/payments", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const { month } = req.query;
    const filter = {};
    if (month) filter.month = month;

    const payments = await Payment.find(filter)
      .populate("tenant property unit")
      .sort({ createdAt: -1 });

    res.json({ tenants: payments });
  } catch (error) {
    console.error("Payments fetch error:", error.message);
    res.status(500).json({ error: "Error fetching payments" });
  }
});

// 🛠️ Maintenance Requests
router.get("/maintenance-requests", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const requests = await Maintenance.find({})
      .populate("tenant", "name email phone")
      .populate("unit", "number")
      .populate("property", "name")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    console.error("Admin maintenance fetch error:", error.message);
    res.status(500).json({ error: "Error fetching maintenance requests" });
  }
});

router.patch("/maintenance-requests/:id", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const request = await Maintenance.findById(req.params.id);
    if (!request)
      return res.status(404).json({ error: "Maintenance request not found" });

    request.status = "completed";
    request.resolvedBy = req.user._id;
    request.resolvedAt = new Date();
    await request.save();

    res.json({ success: true });
  } catch (error) {
    console.error("Admin maintenance update error:", error.message);
    res.status(500).json({ error: "Failed to update maintenance request" });
  }
});

// 📥 Vacate Notices
router.get("/vacate-notices", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const tenants = await Tenant.find({
      "vacateNotice.content": { $exists: true, $ne: "" },
      "vacateNotice.moveOutDate": { $exists: true }
    })
      .populate("unitId", "number")
      .populate("propertyId", "name")
      .select("name vacateNotice unitId propertyId")
      .sort({ "vacateNotice.moveOutDate": -1 });

    const notices = tenants.map(t => ({
      tenantId: t._id,
      name: t.name,
      unit: t.unitId,
      property: t.propertyId,
      vacateNotice: t.vacateNotice
    }));

    res.json(notices);
  } catch (error) {
    console.error("Vacate notices error:", error.message);
    res.status(500).json({ error: "Failed to fetch vacate notices" });
  }
});

// 👥 Tenant CRUD for Admin
router.get("/tenants", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const tenants = await Tenant.find({})
      .populate("unitId", "number")
      .populate("propertyId", "name")
      .select("name email phone unitId propertyId")
      .sort({ name: 1 });

    res.json(tenants);
  } catch (error) {
    console.error("Admin tenant fetch error:", error.message);
    res.status(500).json({ error: "Error fetching tenants" });
  }
});

router.patch("/tenants/:id", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, req.body, {
      new: true
    });
    if (!tenant)
      return res.status(404).json({ error: "Tenant not found" });

    res.json(tenant);
  } catch (error) {
    console.error("Admin tenant update error:", error.message);
    res.status(500).json({ error: "Error updating tenant" });
  }
});

router.delete("/tenants/:id", authenticate, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ error: "Forbidden" });

  try {
    const deleted = await Tenant.findByIdAndDelete(req.params.id);
    if (!deleted)
      return res.status(404).json({ error: "Tenant not found" });

    res.json({ success: true });
  } catch (error) {
    console.error("Admin tenant delete error:", error.message);
    res.status(500).json({ error: "Error deleting tenant" });
  }
});
router.get("/tenants", authenticate, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });

  try {
    const { property } = req.query;
    const query = property ? { propertyId: property } : {};
    const tenants = await Tenant.find(query)
      .populate("unitId", "number type")
      .populate("propertyId", "name")
      .select("name email phone unitId propertyId")
      .sort({ name: 1 });

    res.json(tenants);
  } catch (error) {
    console.error("Admin tenant fetch error:", error.message);
    res.status(500).json({ error: "Error fetching tenants" });
  }
});
router.get("/properties", authenticate, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });

  try {
    const properties = await Property.find().select("_id name");
    res.json(properties);
  } catch (error) {
    res.status(500).json({ error: "Error fetching properties" });
  }
});
router.get("/units", authenticate, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });

  try {
    const { property } = req.query;
    const query = property ? { property: property } : {};
    const units = await Unit.find(query).select("_id number type");
    res.json(units);
  } catch (error) {
    res.status(500).json({ error: "Error fetching units" });
  }
});
export default router;