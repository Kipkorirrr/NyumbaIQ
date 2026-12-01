import express from "express";
import { Payment } from "../models/Payment.js";
import User from "../models/User.js";
import Property from "../models/Property.js";
import Tenant from "../models/Tenant.js";
import Maintenance from "../models/MaintenanceRequest.js";
import { authenticate } from "../middleware/auth.js";
import Unit from "../models/Unit.js";
import Expense from "../models/Expense.js";
import Notice from "../models/Notice.js";
import Organization from "../models/Organization.js";
import { predictDefault, getAiHealth } from "../services/aiClient.js";

const router = express.Router();

// 📊 Dashboard stats
router.get("/dashboard-stats", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
    return res.status(403).json({ error: "Forbidden" });

  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    if (month !== "ALL" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ error: "month must use YYYY-MM format or be ALL" });
    }
    const filter = month === "ALL" ? {} : { month };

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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role))
    return res.status(403).json({ error: "Forbidden" });

  try {
    const tenant = await Tenant.findById(req.params.id);
    if (!tenant)
      return res.status(404).json({ error: "Tenant not found" });

    await Unit.findByIdAndUpdate(tenant.unitId, {
      tenant: null,
      isOccupied: false,
      status: "VACANT"
    });
    await User.findByIdAndUpdate(tenant.user, { isActive: false });
    tenant.tenancyStatus = "ENDED";
    tenant.leaseEndedAt = new Date();
    await tenant.save();

    res.json({ success: true, message: "Tenancy ended and unit marked vacant." });
  } catch (error) {
    console.error("Admin tenant delete error:", error.message);
    res.status(500).json({ error: "Error deleting tenant" });
  }
});
router.get("/tenants", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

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
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const properties = await Property.find().select("_id name");
    res.json(properties);
  } catch (error) {
    res.status(500).json({ error: "Error fetching properties" });
  }
});
router.get("/units", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const { property } = req.query;
    const query = property ? { property: property } : {};
    const units = await Unit.find(query).select("_id number type");
    res.json(units);
  } catch (error) {
    res.status(500).json({ error: "Error fetching units" });
  }
});

router.get("/executive-summary", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    const [year, monthNumber] = month.split("-").map(Number);
    const periodStart = new Date(year, monthNumber - 1, 1);
    const periodEnd = new Date(year, monthNumber, 1);

    const [totalProperties, totalTenants, occupiedUnits] = await Promise.all([
      Property.countDocuments(),
      User.countDocuments({ role: { $in: ["tenant", "TENANT"] } }),
      Unit.find({ isOccupied: true }).select("_id rentAmount monthlyRent")
    ]);

    const expectedRent = occupiedUnits.reduce((sum, unit) =>
      sum + Number(unit.monthlyRent || unit.rentAmount || 0), 0);

    const collectedResult = await Payment.aggregate([
      { $match: { status: "completed", month } },
      {
        $set: {
          rentAmount: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ["$items", []] } }, 0] },
              {
                $sum: {
                  $map: {
                    input: "$items",
                    as: "item",
                    in: { $cond: [{ $eq: ["$$item.category", "RENT"] }, "$$item.amount", 0] }
                  }
                }
              },
              { $cond: [{ $in: ["$type", ["rent", "RENT"]] }, "$amount", 0] }
            ]
          }
        }
      },
      { $group: { _id: null, total: { $sum: "$rentAmount" } } }
    ]);
    const collectedRent = collectedResult[0]?.total || 0;
    const arrears = Math.max(0, expectedRent - collectedRent);
    const collectionProgress = expectedRent > 0
      ? Math.min(100, Math.round((collectedRent / expectedRent) * 100))
      : 0;

    const tenants = await Tenant.find({})
      .populate("propertyId", "name")
      .populate("unitId", "number monthlyRent rentAmount")
      .select("name email phone rentAmount leasePeriod propertyId unitId user")
      .lean();

    const maintenanceInsights = await Maintenance.find({})
      .populate("property", "name")
      .populate("unit", "number")
      .populate("tenant", "name")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const riskWatchlist = [];
    const tenantRiskScores = [];
    for (const tenant of tenants) {
      const tenantUserId = tenant.user;
      if (!tenantUserId) continue;

      const history = await Payment.find({
        tenant: tenantUserId,
        status: { $in: ["completed", "failed", "pending"] },
        month: { $exists: true }
      }).sort({ month: -1 }).limit(6).lean();

      const completed = history.filter((payment) => payment.status === "completed");
      const paymentDays = completed.map((payment) =>
        payment.verifiedAt ? new Date(payment.verifiedAt).getDate() : new Date(payment.createdAt).getDate()
      );
      const drift = paymentDays.length > 1
        ? Math.abs(paymentDays.reduce((sum, day, index, days) =>
          sum + (index ? day - days[index - 1] : 0), 0) / (paymentDays.length - 1))
        : 0;
      const partialFrequency = history.length
        ? history.filter((payment) => payment.status === "pending" || payment.status === "failed").length / history.length
        : 0;
      const rent = Number(tenant.rentAmount || tenant.unitId?.monthlyRent || tenant.unitId?.rentAmount || 0);
      const arrearsBalance = Math.max(0, rent - collectedRent);

      let probability = null;
      const explanations = [];
      try {
        const prediction = await predictDefault({
          tenant_id: String(tenantUserId),
          payment_day_drift: drift,
          partial_payment_frequency: partialFrequency,
          arrears_balance: arrearsBalance,
          lease_tenure_months: parseInt(tenant.leasePeriod, 10) || 12
        });
        probability = prediction.probability;
        explanations.push(...prediction.explanations);
      } catch {
        probability = Math.min(0.99,
          0.08 + Math.min(0.35, drift * 0.055) + partialFrequency * 0.20 +
          Math.min(0.35, arrearsBalance / 50000));
        if (drift > 2) explanations.push(`Payment date drifted by ${drift.toFixed(1)} days`);
        if (partialFrequency > 0) explanations.push(`Partial or failed payment frequency is ${partialFrequency.toFixed(2)}`);
        if (arrearsBalance > 0) explanations.push(`Arrears balance is KES ${arrearsBalance.toFixed(0)}`);
      }

      const score = {
        tenantId: tenantUserId,
        name: tenant.name,
        phone: tenant.phone,
        property: tenant.propertyId?.name || "",
        unit: tenant.unitId?.number || "",
        probability: Number(probability),
        riskBand: probability >= 0.70 ? "HIGH" : probability >= 0.40 ? "MEDIUM" : "LOW",
        arrearsBalance,
        explanations
      };
      tenantRiskScores.push(score);
      if (probability >= 0.70) riskWatchlist.push(score);
    }

    const flaggedExpenses = await Expense.find({
      $or: [
        { reviewStatus: "PENDING" },
        {
          "aiAudit.isFlagged": true,
          reviewStatus: { $nin: ["APPROVED", "REJECTED", "DISMISSED"] }
        }
      ]
    })
      .populate("property", "name")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .lean();

    const expenseAggregate = await Expense.aggregate([
      {
        $match: {
          date: { $gte: periodStart, $lt: periodEnd },
          reviewStatus: { $ne: "REJECTED" }
        }
      },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const allowableExpenses = expenseAggregate[0]?.total || 0;

    res.json({
      month,
      kpis: {
        totalProperties,
        totalTenants,
        occupiedUnits: occupiedUnits.length,
        expectedRent,
        collectedRent,
        arrears,
        collectionProgress,
        allowableExpenses,
        taxableRentalIncome: Math.max(0, collectedRent - allowableExpenses)
      },
      riskWatchlist: riskWatchlist.sort((a, b) => b.probability - a.probability),
      tenantRiskScores: tenantRiskScores.sort((a, b) => b.probability - a.probability),
      flaggedExpenses,
      maintenanceInsights
    });
  } catch (error) {
    console.error("Executive summary error:", error);
    res.status(500).json({ error: "Could not load executive summary" });
  }
});

router.patch("/expenses/:id/review", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const allowed = ["APPROVED", "REJECTED", "DISMISSED"];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ error: "Invalid review status" });
  }
  const expense = await Expense.findByIdAndUpdate(
    req.params.id,
    { reviewStatus: req.body.status },
    { new: true }
  );
  if (!expense) return res.status(404).json({ error: "Expense not found" });
  res.json(expense);
});

router.post("/tenants/:id/reminder", authenticate, async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const tenant = await User.findOne({
    _id: req.params.id,
    role: { $in: ["tenant", "TENANT"] }
  });
  if (!tenant) return res.status(404).json({ error: "Tenant not found" });

  const month = String(req.body.month || new Date().toISOString().slice(0, 7));
  await Notice.create({
    organizationId: req.user.organizationId,
    content: `Friendly rent reminder: please settle your ${month} rent balance.`,
    sender: "NyumbaIQ",
    property: tenant.property || null
  });

  res.json({
    success: true,
    channel: "in-app notice",
    tenantId: tenant._id,
    message: `Reminder queued for ${tenant.name}`
  });
});

router.get("/platform/organizations", authenticate, async (req, res) => {
  if (req.user.role !== "SUPER_ADMIN") return res.status(403).json({ error: "Super admin access required" });
  const organizations = await Organization.find()
    .populate("owner", "name email phone")
    .sort({ createdAt: -1 });
  res.json({ organizations });
});

router.patch("/platform/organizations/:id/verify", authenticate, async (req, res) => {
  if (req.user.role !== "SUPER_ADMIN") return res.status(403).json({ error: "Super admin access required" });
  const organization = await Organization.findByIdAndUpdate(
    req.params.id,
    { status: "ACTIVE", isVerified: true, verifiedAt: new Date() },
    { new: true }
  ).populate("owner", "name email phone");
  if (!organization) return res.status(404).json({ error: "Organization not found" });
  res.json({ organization });
});

router.patch("/platform/organizations/:id/status", authenticate, async (req, res) => {
  if (req.user.role !== "SUPER_ADMIN") return res.status(403).json({ error: "Super admin access required" });
  if (!["ACTIVE", "PENDING", "SUSPENDED"].includes(req.body.status)) {
    return res.status(400).json({ error: "Invalid organization status" });
  }
  const organization = await Organization.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  ).populate("owner", "name email phone");
  if (!organization) return res.status(404).json({ error: "Organization not found" });
  res.json({ organization });
});

router.get("/platform/summary", authenticate, async (req, res) => {
  if (req.user.role !== "SUPER_ADMIN") return res.status(403).json({ error: "Super admin access required" });
  const [organizations, properties, units, occupiedUnits, tenants, completedPayments, propertiesByCity] = await Promise.all([
    Organization.find().populate("owner", "name email phone").sort({ createdAt: -1 }).lean(),
    Property.countDocuments(),
    Unit.countDocuments(),
    Unit.countDocuments({ isOccupied: true }),
    Tenant.countDocuments(),
    Payment.aggregate([
      { $match: { status: "completed" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]),
    Property.aggregate([
      { $group: { _id: { $ifNull: ["$city", "Unspecified"] }, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ])
  ]);
  let aiStatus = { status: "unavailable" };
  try {
    aiStatus = await getAiHealth();
  } catch (error) {
    console.warn("AI health check unavailable:", error.message);
  }

  res.json({
    organizations,
    totalOrganizations: organizations.length,
    properties,
    units,
    occupiedUnits,
    occupancyRate: units ? Math.round((occupiedUnits / units) * 100) : 0,
    tenants,
    collected: completedPayments[0]?.total || 0,
    completedPayments: completedPayments[0]?.count || 0,
    propertiesByCity,
    aiStatus
  });
});
export default router;