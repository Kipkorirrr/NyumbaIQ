import express from "express";
import { authenticate } from "../middleware/auth.js";
import { Payment } from "../models/Payment.js";
import Tenant from "../models/Tenant.js";
import { generateReceiptPDF } from "../utils/receipt.js";
import { requirePermission } from "../middleware/rbac.js";

const router = express.Router();

// GET /api/receipts — return all completed payments for the tenant
router.get("/", authenticate, requirePermission("receipt:read:self"), async (req, res) => {
  try {
    if (!["tenant", "TENANT"].includes(req.user.role)) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const receipts = await Payment.find({
      tenant: req.user._id,
      status: "completed"
    })
      .sort({ createdAt: -1 })
      .select("-__v");

    res.json(receipts.map((receipt) => ({
      ...receipt.toObject(),
      mpesaReceiptNumber: receipt.mpesaReceiptNumber || receipt.receiptUrl || null,
      receiptVerificationHash: receipt.receiptVerificationHash || null
    })));
  } catch (err) {
    console.error("Error fetching receipts:", err);
    res.status(500).json({ error: "Could not fetch receipts" });
  }
});

// GET /api/receipts/:id/pdf — generate and stream a single receipt PDF
router.get("/:id/pdf", authenticate, async (req, res) => {
  try {
    if (!["tenant", "TENANT"].includes(req.user.role)) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const payment = await Payment.findOne({
      _id: req.params.id,
      tenant: req.user._id,
      status: "completed"
    })
      .populate("unit property")
      .lean();

    if (!payment) {
      return res.status(404).json({ error: "Receipt not found" });
    }

    const tenant = await Tenant.findOne({ user: req.user._id }).lean();
    if (!tenant) {
      return res.status(404).json({ error: "Tenant profile missing" });
    }

    const pdfBuffer = await generateReceiptPDF(payment, tenant);

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Receipt-${payment._id}.pdf"`
    });

    res.send(pdfBuffer);
  } catch (err) {
    console.error("Error generating receipt PDF:", err);
    res.status(500).json({ error: "Could not generate PDF" });
  }
});

export default router;