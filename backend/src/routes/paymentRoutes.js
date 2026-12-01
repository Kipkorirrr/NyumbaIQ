import express from "express";
import mongoose from "mongoose";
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
import Organization from "../models/Organization.js";
import AuditLog from "../models/AuditLog.js";
import Notification from "../models/Notification.js";
import { createUploadMiddleware, getPublicFileUrl } from "../services/storageService.js";

const router = express.Router();
const proofUpload = createUploadMiddleware("payment-proofs", "proofImage", 1);
const paymentCategories = new Set(["RENT", "DEPOSIT", "WATER", "ELECTRICITY", "GARBAGE", "OTHER"]);
const currentMonth = () => new Date().toISOString().slice(0, 7);
const isValidMonth = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

function normalizeItems(body) {
  const legacyCategory = String(body.type || body.billType || "RENT").toUpperCase();
  let submittedItems = body.items;
  if (typeof submittedItems === "string") {
    try {
      submittedItems = JSON.parse(submittedItems);
    } catch {
      throw new Error("Payment items must be valid JSON");
    }
  }
  const sourceItems = body.items === undefined
    ? [{
      category: legacyCategory === "MAINTENANCE" ? "OTHER" : legacyCategory,
      description: body.description || body.type || body.billType || "Rent",
      amount: body.amount
    }]
    : submittedItems;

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

async function addDepositPayment(tenantId, items, session) {
  const depositAmount = items
    .filter(item => item.category === "DEPOSIT")
    .reduce((total, item) => total + Number(item.amount), 0);
  if (!depositAmount) return;

  const result = await Tenant.updateOne(
    { user: tenantId },
    { $inc: { depositPaid: depositAmount }, $set: { depositStatus: "HELD" } },
    session ? { session } : {}
  );
  if (!result.matchedCount) {
    throw new Error("Tenant deposit record could not be updated");
  }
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
      await addDepositPayment(req.user._id, paymentData.items);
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
    if (req.query.status) {
      const requestedStatus = String(req.query.status).toUpperCase();
      const statuses = {
        PENDING: "pending",
        PENDING_APPROVAL: "PENDING_APPROVAL",
        COMPLETED: "completed",
        FAILED: "failed",
        CANCELLED: "cancelled",
        REJECTED: "rejected"
      };
      if (!statuses[requestedStatus]) {
        return res.status(400).json({ error: "Unsupported payment status filter" });
      }
      filter.status = statuses[requestedStatus];
    }

    if (["tenant", "TENANT"].includes(role)) {
      filter.tenant = req.user._id;
    } else if (["caretaker", "CARETAKER"].includes(role)) {
      if (filter.status === "PENDING_APPROVAL") {
        const organization = await Organization.findById(req.user.organizationId).select("paymentConfig");
        if (organization?.paymentConfig?.caretakerCanApprovePayments !== true) {
          return res.status(403).json({ error: "Your organization has not enabled caretaker payment approvals" });
        }
      }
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
  const rawSmsText = String(req.body.rawSmsText || "").trim();
  if (rawSmsText.length > 3000) return res.status(400).json({ error: "SMS text is too long" });
  const submittedReceipt = String(req.body.mpesaReceiptNumber || req.body.proofReference || "")
    .trim()
    .toUpperCase();
  const extractedReceipt = rawSmsText.match(/(?:^|[^A-Z0-9])([A-Z0-9]{10})(?![A-Z0-9])/i)?.[1]
    ?.toUpperCase();
  if (rawSmsText && !extractedReceipt) {
    return res.status(400).json({ error: "Could not find a 10-character M-Pesa receipt code in the SMS" });
  }
  const mpesaReceiptNumber = extractedReceipt || submittedReceipt || undefined;
  const proofFile = req.files?.[0] || req.file;
  if (!mpesaReceiptNumber && !proofFile) {
    return res.status(400).json({ error: "Provide an M-Pesa receipt code, SMS text, or proof image" });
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

    if (mpesaReceiptNumber && await Payment.exists({ mpesaReceiptNumber })) {
      return res.status(409).json({ error: "This M-Pesa receipt number has already been submitted" });
    }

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
      manualProofReference: mpesaReceiptNumber || "IMAGE_PROOF",
      mpesaReceiptNumber,
      rawSmsText: rawSmsText || undefined,
      proofImageUrl: proofFile ? getPublicFileUrl("payment-proofs", proofFile.filename) : undefined,
      status: "PENDING_APPROVAL"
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
    if (error.code === 11000) {
      return res.status(409).json({ error: "This M-Pesa receipt number has already been submitted" });
    }
    return res.status(500).json({ error: "Payment proof submission failed" });
  }
}

router.post("/manual-proof", authenticate, requirePermission("payment:create"), proofUpload, submitManualProof);

router.post("/", authenticate, requirePermission("payment:create"), (req, res) =>
  req.body.paymentMethod === "manual" || req.body.proofReference !== undefined
    ? submitManualProof(req, res)
    : processStkPayment(req, res)
);

router.post("/stk", authenticate, requirePermission("payment:create"), processStkPayment);

router.get("/config", authenticate, async (req, res) => {
  try {
    let organizationId = req.user.organizationId;
    if (["tenant", "TENANT"].includes(req.user.role)) {
      const tenant = await Tenant.findOne({ user: req.user._id }).select("organizationId");
      organizationId = tenant?.organizationId;
    }
    if (!organizationId) return res.status(404).json({ error: "Organization payment details not found" });

    const organization = await Organization.findById(organizationId).select("name paymentConfig");
    if (!organization) return res.status(404).json({ error: "Organization payment details not found" });
    res.json({
      organizationName: organization.name,
      paymentConfig: organization.paymentConfig
    });
  } catch (error) {
    console.error("GET /api/payments/config error:", error);
    res.status(500).json({ error: "Could not load payment settings" });
  }
});

router.patch("/config", authenticate, async (req, res) => {
  if (!["ORG_OWNER", "LANDLORD"].includes(String(req.user.role || "").toUpperCase())) {
    return res.status(403).json({ error: "Only landlords can update payment settings" });
  }
  const config = req.body?.paymentConfig || req.body || {};
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return res.status(400).json({ error: "paymentConfig must be an object" });
  }
  const allowedChannels = ["MPESA_PAYBILL", "MPESA_TILL", "MPESA_PHONE", "BANK_TRANSFER"];
  if (config.channel !== undefined && !allowedChannels.includes(config.channel)) {
    return res.status(400).json({ error: "Unsupported payment channel" });
  }
  if (
    config.caretakerCanApprovePayments !== undefined &&
    typeof config.caretakerCanApprovePayments !== "boolean"
  ) {
    return res.status(400).json({ error: "caretakerCanApprovePayments must be a boolean" });
  }

  try {
    const organization = await Organization.findById(req.user.organizationId);
    if (!organization) return res.status(404).json({ error: "Organization not found" });
    const nextConfig = {
      ...(organization.paymentConfig?.toObject?.() || organization.paymentConfig || {}),
      ...Object.fromEntries(
        ["channel", "accountNumber", "accountName", "kraPin", "caretakerCanApprovePayments"]
          .filter(key => config[key] !== undefined)
          .map(key => [key, config[key]])
      )
    };
    for (const key of ["accountNumber", "accountName", "kraPin"]) {
      if (nextConfig[key] !== undefined && typeof nextConfig[key] !== "string") {
        return res.status(400).json({ error: `${key} must be a string` });
      }
      if (typeof nextConfig[key] === "string") nextConfig[key] = nextConfig[key].trim();
    }
    organization.paymentConfig = nextConfig;
    await organization.save();
    res.json({ paymentConfig: organization.paymentConfig });
  } catch (error) {
    console.error("PATCH /api/payments/config error:", error);
    res.status(500).json({ error: "Could not update payment settings" });
  }
});

router.patch("/:id/review", authenticate, async (req, res) => {
  const role = String(req.user.role || "").toUpperCase();
  const isLandlord = ["ORG_OWNER", "LANDLORD"].includes(role);
  const isCaretaker = role === "CARETAKER";
  if (!isLandlord && !isCaretaker) {
    return res.status(403).json({ error: "Only landlords or permitted caretakers can review payments" });
  }

  const decision = String(req.body.decision || "").toUpperCase();
  if (!["APPROVE", "REJECT"].includes(decision)) {
    return res.status(400).json({ error: "decision must be APPROVE or REJECT" });
  }
  const rejectionReason = String(req.body.rejectionReason || "").trim();
  if (decision === "REJECT" && !rejectionReason) {
    return res.status(400).json({ error: "A rejection reason is required" });
  }

  try {
    const organization = await Organization.findById(req.user.organizationId);
    if (!organization) return res.status(404).json({ error: "Organization not found" });
    if (isCaretaker && organization.paymentConfig?.caretakerCanApprovePayments !== true) {
      return res.status(403).json({ error: "Your organization has not enabled caretaker payment approvals" });
    }

    const session = await mongoose.startSession();
    let updatedPaymentId;
    try {
      await session.withTransaction(async () => {
        const payment = await Payment.findOne({
          _id: req.params.id,
          organizationId: req.user.organizationId
        }).session(session);
        if (!payment) {
          const error = new Error("Payment not found");
          error.status = 404;
          throw error;
        }
        if (payment.status !== "PENDING_APPROVAL") {
          const error = new Error("Only payments pending approval can be reviewed");
          error.status = 409;
          throw error;
        }
        if (isCaretaker) {
          const assignedProperty = await Property.findOne({
            _id: payment.property,
            $or: [
              { caretaker: req.user._id },
              { _id: { $in: [...(req.user.propertyIds || []), req.user.property].filter(Boolean) } }
            ]
          }).session(session);
          if (!assignedProperty) {
            const error = new Error("Payment is outside your assigned properties");
            error.status = 403;
            throw error;
          }
        }

        const previousState = {
          status: payment.status,
          rejectionReason: payment.rejectionReason || null
        };
        if (decision === "APPROVE") {
          payment.status = "completed";
          payment.verifiedAt = new Date();
          payment.rejectionReason = null;
          payment.receiptVerificationHash = createReceiptVerificationHash(payment);
          await addDepositPayment(payment.tenant, payment.items || [], session);
        } else {
          payment.status = "rejected";
          payment.rejectionReason = rejectionReason;
        }
        await payment.save({ session });

        const newState = {
          status: payment.status,
          rejectionReason: payment.rejectionReason || null
        };
        await AuditLog.create([{
          actorId: req.user._id,
          actorRole: req.user.role,
          action: decision === "APPROVE" ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
          targetType: "Payment",
          targetId: String(payment._id),
          previousState,
          newState,
          ipAddress: req.ip
        }], { session });
        await Notification.create([{
          userId: payment.tenant,
          title: decision === "APPROVE" ? "Payment approved" : "Payment proof rejected",
          body: decision === "APPROVE"
            ? `Your payment for ${payment.month} was approved.`
            : `Your payment proof for ${payment.month} was rejected: ${rejectionReason}`,
          link: "/receipts"
        }], { session });
        updatedPaymentId = payment._id;
      });
    } finally {
      await session.endSession();
    }

    const payment = await Payment.findById(updatedPaymentId)
      .populate("tenant property unit")
      .lean();
    return res.json({
      payment,
      message: decision === "APPROVE" ? "Payment approved successfully" : "Payment rejected successfully"
    });
  } catch (error) {
    console.error("PATCH /api/payments/:id/review error:", error);
    return res.status(error.status || (error.code === 11000 ? 409 : 500)).json({
      error: error.status || error.code === 11000 ? error.message : "Payment review failed"
    });
  }
});

router.delete("/:id", authenticate, async (req, res) => {
  if (!["ORG_OWNER", "LANDLORD", "ADMIN", "SUPER_ADMIN"].includes(String(req.user.role || "").toUpperCase())) {
    return res.status(403).json({ error: "Only landlords can delete payments" });
  }
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId
    });
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    if (["completed", "COMPLETED", "PENDING_APPROVAL"].includes(payment.status)) {
      return res.status(409).json({ error: "Completed or pending-approval payments cannot be deleted" });
    }
    await payment.deleteOne();
    return res.json({ message: "Payment deleted" });
  } catch (error) {
    console.error("DELETE /api/payments/:id error:", error);
    return res.status(500).json({ error: "Could not delete payment" });
  }
});

// 🧾 Get receipt by payment ID
router.get("/receipt/:id", authenticate, async (req, res) => {
  try {
    const role = String(req.user.role || "").toUpperCase();
    const payment = await Payment.findById(req.params.id)
      .populate("tenant unit property");

    if (!payment) {
      return res.status(404).json({ error: "Receipt not found" });
    }
    if (["TENANT"].includes(role)) {
      if (String(payment.tenant?._id || payment.tenant) !== String(req.user._id)) {
        return res.status(403).json({ error: "Receipt outside tenant scope" });
      }
    } else if (["CARETAKER"].includes(role)) {
      const property = await Property.findOne({
        _id: payment.property?._id || payment.property,
        $or: [
          { caretaker: req.user._id },
          { _id: { $in: [...(req.user.propertyIds || []), req.user.property].filter(Boolean) } }
        ]
      }).select("_id");
      if (!property) return res.status(403).json({ error: "Receipt outside assigned properties" });
    } else if (["ORG_OWNER", "LANDLORD", "ADMIN", "SUPER_ADMIN"].includes(role)) {
      if (String(payment.organizationId) !== String(req.user.organizationId)) {
        return res.status(403).json({ error: "Receipt outside your organization" });
      }
    } else {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const timestamp = payment.createdAt instanceof Date && !isNaN(payment.createdAt)
      ? payment.createdAt
      : new Date();
    const organization = await Organization.findById(payment.organizationId)
      .select("name paymentConfig")
      .lean();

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
      organizationName: organization?.name || "",
      paymentConfig: organization?.paymentConfig || {},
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