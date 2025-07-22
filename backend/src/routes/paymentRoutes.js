import express from "express";
import { authenticate } from "../middleware/auth.js";
// import { stkPush } from "../utils/mpesa.js"; // 🔒 disabled for now
import Tenant from "../models/Tenant.js";
import { Payment } from "../models/Payment.js";
import { generateReceiptPDF } from "../utils/receipt.js";
import { sendReceiptEmail } from "../utils/email.js";

const router = express.Router();

// 💰 Simulated or future live payment
router.post("/stk", authenticate, async (req, res) => {
  if (req.user.role !== "tenant") {
    return res.status(403).json({ error: "Only tenants can initiate payments" });
  }

  try {
    const tenant = await Tenant.findOne({ user: req.user._id })
      .populate("unitId propertyId");

    if (!tenant) {
      return res.status(404).json({ error: "Tenant profile not found" });
    }

    const { month, amount: amt, phone: phoneInput, type = "rent" } = req.body;
    const amount = parseFloat(amt);

    if (!month) {
      return res.status(400).json({ error: "Month is required" });
    }
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Enter a valid amount" });
    }

    const existing = await Payment.findOne({
      tenant: req.user._id,
      month,
      type,
      status: "completed"
    });

    if (existing) {
      return res.status(409).json({ error: `A ${type} payment for ${month} already exists.` });
    }

    const payment = await Payment.create({
      tenant: req.user._id,
      unit: tenant.unitId._id,
      property: tenant.propertyId._id,
      amount,
      month,
      type,
      status: "completed"
    });

    // 🔌 M-Pesa push logic (disabled for now)
    // const callbackURL = `${process.env.BASE_URL}/api/mpesa/callback`;
    // await stkPush({
    //   phone: phoneInput || tenant.phone,
    //   amount,
    //   accountRef: tenant._id.toString(),
    //   callbackURL
    // });

    try {
      const pdfBuffer = await generateReceiptPDF(payment, tenant);
      await sendReceiptEmail(tenant, payment, pdfBuffer);
    } catch (emailErr) {
      console.warn("PDF/email dispatch failed:", emailErr.message);
    }

    res.status(200).json({
      success: true,
      paymentId: payment._id,
      message: `Simulated ${type} payment recorded for ${month}.`
    });
  } catch (err) {
    console.error("POST /api/payments/stk error:", err.message);
    res.status(500).json({ error: "Payment initiation failed" });
  }
});

// 🧾 Get receipt by payment ID
router.get("/receipt/:id", authenticate, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate("tenant unit property");

    if (!payment) {
      return res.status(404).json({ error: "Receipt not found" });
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
      month: payment.month,
      amount: payment.amount,
      property: payment.property?.name || "",
      unit: payment.unit?.number || "",
      status: payment.status,
      timestamp
    });
  } catch (err) {
    console.error("GET /api/payments/receipt/:id error:", err.message);
    res.status(500).json({ error: "Failed to generate receipt" });
  }
});

export default router;