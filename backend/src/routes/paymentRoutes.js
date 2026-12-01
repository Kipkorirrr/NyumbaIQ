import express from "express";
import { authenticate } from "../middleware/auth.js";
// import { stkPush } from "../utils/mpesa.js"; // 🔒 disabled for now
import Tenant from "../models/Tenant.js";
import { Payment } from "../models/Payment.js";
import { generateReceiptPDF } from "../utils/receipt.js";
import { sendReceiptEmail } from "../utils/email.js";
import { requirePermission } from "../middleware/rbac.js";
import { stkPush } from "../utils/mpesa.js";
import { createReceiptVerificationHash } from "../utils/receipt.js";
import Property from "../models/Property.js";

const router = express.Router();
const paymentCategories = new Set(["RENT", "DEPOSIT", "WATER", "ELECTRICITY", "GARBAGE", "OTHER"]);
const currentMonth = () => new Date().toISOString().slice(0, 7);
const isValidMonth = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

function normalizeItems(body) {
  const legacyCategory = String(body.type || body.billType || "RENT").toUpperCase();
  const sourceItems = body.items === undefined
    ? [{
      category: legacyCategory === "MAINTENANCE" ? "OTHER" : legacyCategory,
      description: body.description || body.type || body.billType || "Rent",
      amount: body.amount
    }]
    : body.items;

  if (!Array.isArray(sourceItems) || !sourceItems.length) {
    throw new Error("Add at least one payment item");
  }

  const items = sourceItems.map(item => {
    const category = String(item?.category || "").trim().toUpperCase();
    const description = String(item?.description || "").trim();
    const amount = Number(item?.amount);

    if (!paymentCategories.has(category)) {
      throw new Error("Each payment item must have a valid category");
    }
    if (!description) throw new Error("Each payment item needs a description");
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Each payment item must have a valid amount");
    }

    return { category, description, amount };
  });

  const totalAmount = items.reduce((total, item) => total + item.amount, 0);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error("Enter a valid total amount");
  }

  return {
    items,
    totalAmount,
    paymentCategory: items.length > 1 ? "BUNDLED" : items[0].category,
    type: items.length > 1
      ? "other"
      : ({ RENT: "rent", WATER: "water" }[items[0].category] || "other")
  };
}

async function findTenantPaymentContext(req, res) {
  const tenant = await Tenant.findOne({ user: req.user._id }).populate("unitId propertyId");
  if (!tenant) {
    res.status(404).json({ error: "Tenant profile not found" });
    return null;
  }
  if (!tenant.unitId || !tenant.propertyId) {
    res.status(400).json({ error: "Tenant must be assigned to a unit and property before paying" });
    return null;
  }
  return tenant;
}

async function hasCompletedRentPayment(tenantId, billingMonth) {
  return Payment.findOne({
    tenant: tenantId,
    month: billingMonth,
    status: { $in: ["completed", "COMPLETED"] },
    $or: [
      { "items.category": "RENT" },
      {
        $and: [
          { $or: [{ items: { $exists: false } }, { items: { $size: 0 } }] },
          { type: { $in: ["rent", "RENT"] } }
        ]
      }
    ]
  });
}

async function processStkPayment(req, res) {
  if (!["tenant", "TENANT"].includes(req.user.role)) {
    return res.status(403).json({ error: "Only tenants can initiate payments" });
  }

  const billingMonth = String(req.body.billingMonth || req.body.month || "");
  if (!isValidMonth(billingMonth)) {
    return res.status(400).json({ error: "billingMonth must use YYYY-MM format" });
  }

  let paymentData;
  try {
    paymentData = normalizeItems(req.body);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  try {
    const tenant = await findTenantPaymentContext(req, res);
    if (!tenant) return;

    if (paymentData.items.some(item => item.category === "RENT")) {
      const existing = await hasCompletedRentPayment(req.user._id, billingMonth);
      if (existing) {
        return res.status(409).json({ error: `A rent payment for ${billingMonth} already exists.` });
      }
    }

    const phone = String(req.body.phone || tenant.phone || "").replace(/\D/g, "");
    const payment = await Payment.create({
      tenant: req.user._id,
      organizationId: req.user.organizationId,
      unit: tenant.unitId._id,
      property: tenant.propertyId._id,
      amount: paymentData.totalAmount,
      totalAmount: paymentData.totalAmount,
      items: paymentData.items,
      paymentCategory: paymentData.paymentCategory,
      month: billingMonth,
      type: paymentData.type,
      paymentMethod: "mpesa",
      status: "pending",
      mpesaPhoneNumber: phone
    });

    const mpesaConfigured = Boolean(
      process.env.MPESA_CONSUMER_KEY &&
      process.env.MPESA_CONSUMER_SECRET &&
      process.env.MPESA_SHORTCODE &&
      process.env.MPESA_PASSKEY
    );

    if (!mpesaConfigured) {
      payment.status = "completed";
      payment.mpesaReceiptNumber = `SIM-${Date.now()}-${payment._id}`;
      payment.receiptUrl = payment.mpesaReceiptNumber;
      payment.verifiedAt = new Date();
      payment.receiptVerificationHash = createReceiptVerificationHash(payment);
      await payment.save();
    } else {
      try {
        const callbackURL = `${process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`}/api/mpesa/callback`;
        const stkResponse = await stkPush({
          phone,
          amount: paymentData.totalAmount,
          accountRef: tenant._id.toString(),
          callbackURL
        });

        payment.checkoutRequestId = stkResponse.CheckoutRequestID || null;
        payment.merchantRequestId = stkResponse.MerchantRequestID || null;
        await payment.save();
      } catch (mpesaError) {
        payment.status = "failed";
        payment.mpesaResultDescription = mpesaError.message;
        await payment.save();
        throw mpesaError;
      }
    }

    if (payment.status === "completed") {
      try {
        const pdfBuffer = await generateReceiptPDF(payment, tenant);
        await sendReceiptEmail(tenant, payment, pdfBuffer);
      } catch (emailErr) {
        console.warn("PDF/email dispatch failed:", emailErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      paymentId: payment._id,
      status: payment.status,
      checkoutRequestId: payment.checkoutRequestId,
      totalAmount: paymentData.totalAmount,
      message: payment.status === "completed"
        ? `Simulated payment recorded for ${billingMonth}.`
        : `M-Pesa STK Push initiated for ${billingMonth}.`
    });
  } catch (err) {
    console.error("POST /api/payments/stk error:", err.message);
    return res.status(500).json({ error: "Payment initiation failed" });
  }
}

// GET /api/payments?month=YYYY-MM|ALL
router.get("/", authenticate, async (req, res) => {
  try {
    const month = String(req.query.month || currentMonth());
    if (month !== "ALL" && !isValidMonth(month)) {
      return res.status(400).json({ error: "month must use YYYY-MM format or be ALL" });
    }

    const role = String(req.user.role || "");
    const filter = month === "ALL" ? {} : { month };

    if (["tenant", "TENANT"].includes(role)) {
      filter.tenant = req.user._id;
    } else if (["caretaker", "CARETAKER"].includes(role)) {
      const assigned = await Property.find({ caretaker: req.user._id }).select("_id");
      const propertyIds = [
        ...(req.user.propertyIds || []),
        req.user.property,
        ...assigned.map(property => property._id)
      ].filter(Boolean).map(String);
      filter.property = { $in: [...new Set(propertyIds)] };
    } else if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(role)) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const payments = await Payment.find(filter)
      .populate("tenant property unit")
      .sort({ createdAt: -1 });
    return res.json(payments);
  } catch (error) {
    console.error("GET /api/payments error:", error.message);
    return res.status(500).json({ error: "Error fetching payments" });
  }
});

// Manual payment proof submission; the payment remains pending for review.
async function submitManualProof(req, res) {
  if (!["tenant", "TENANT"].includes(req.user.role)) {
    return res.status(403).json({ error: "Only tenants can submit payment proof" });
  }

  const billingMonth = String(req.body.billingMonth || req.body.month || "");
  if (!isValidMonth(billingMonth)) {
    return res.status(400).json({ error: "billingMonth must use YYYY-MM format" });
  }
  const proofReference = String(req.body.proofReference || "").trim();
  if (!proofReference) {
    return res.status(400).json({ error: "Payment proof reference is required" });
  }

  let paymentData;
  try {
    paymentData = normalizeItems(req.body);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  try {
    const tenant = await findTenantPaymentContext(req, res);
    if (!tenant) return;

    if (paymentData.items.some(item => item.category === "RENT")) {
      const existing = await hasCompletedRentPayment(req.user._id, billingMonth);
      if (existing) {
        return res.status(409).json({ error: `A rent payment for ${billingMonth} already exists.` });
      }
    }

    const payment = await Payment.create({
      tenant: req.user._id,
      organizationId: req.user.organizationId,
      unit: tenant.unitId._id,
      property: tenant.propertyId._id,
      amount: paymentData.totalAmount,
      totalAmount: paymentData.totalAmount,
      items: paymentData.items,
      paymentCategory: paymentData.paymentCategory,
      month: billingMonth,
      type: paymentData.type,
      paymentMethod: "manual",
      manualProofReference: proofReference,
      status: "pending"
    });

    return res.status(201).json({
      success: true,
      paymentId: payment._id,
      status: payment.status,
      totalAmount: paymentData.totalAmount,
      message: "Payment proof submitted for review."
    });
  } catch (error) {
    console.error("POST /api/payments manual proof error:", error.message);
    return res.status(500).json({ error: "Payment proof submission failed" });
  }
}

router.post("/", authenticate, requirePermission("payment:create"), (req, res) =>
  req.body.paymentMethod === "manual" || req.body.proofReference !== undefined
    ? submitManualProof(req, res)
    : processStkPayment(req, res)
);

router.post("/stk", authenticate, requirePermission("payment:create"), processStkPayment);

// 🧾 Get receipt by payment ID
router.get("/receipt/:id", authenticate, requirePermission("receipt:read:self"), async (req, res) => {
  try {
    if (!["tenant", "TENANT"].includes(req.user.role)) {
      return res.status(403).json({ error: "Only tenants can view their receipts" });
    }
    const payment = await Payment.findById(req.params.id)
      .populate("tenant unit property");

    if (!payment) {
      return res.status(404).json({ error: "Receipt not found" });
    }
    if (String(payment.tenant?._id || payment.tenant) !== String(req.user._id)) {
      return res.status(403).json({ error: "Receipt outside tenant scope" });
    }

    const timestamp = payment.createdAt instanceof Date && !isNaN(payment.createdAt)
      ? payment.createdAt
      : new Date();

    res.json({
      receiptId: payment._id,
      name: payment.tenant?.name || "",
      email: payment.tenant?.email || "",
      phone: payment.tenant?.phone || "",
      type: payment.type || "rent",
      paymentCategory: payment.paymentCategory || (payment.type || "rent").toUpperCase(),
      paymentMethod: payment.paymentMethod || "mpesa",
      items: payment.items || [],
      month: payment.month,
      amount: payment.amount,
      totalAmount: payment.totalAmount || payment.amount,
      property: payment.property?.name || "",
      unit: payment.unit?.number || "",
      status: payment.status,
      mpesaReceiptNumber: payment.mpesaReceiptNumber || payment.receiptUrl || null,
      receiptVerificationHash: payment.receiptVerificationHash || null,
      verifiedAt: payment.verifiedAt || null,
      timestamp
    });
  } catch (err) {
    console.error("GET /api/payments/receipt/:id error:", err.message);
    res.status(500).json({ error: "Failed to generate receipt" });
  }
});

export default router;