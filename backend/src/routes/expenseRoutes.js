import express from "express";
import Expense from "../models/Expense.js";
import Unit from "../models/Unit.js";
import Property from "../models/Property.js";
import { authenticate } from "../middleware/auth.js";
import { requirePermission, assertCaretakerProperty } from "../middleware/rbac.js";
import { auditExpense } from "../services/aiClient.js";

const router = express.Router();

router.get("/", authenticate, requirePermission("expense:read"), async (req, res) => {
  const filter = {};
  if (req.user.role === "CARETAKER" || req.user.role === "caretaker") {
    const propertyIds = req.user.propertyIds?.length ? req.user.propertyIds : [req.user.property].filter(Boolean);
    filter.property = { $in: propertyIds };
  }
  const expenses = await Expense.find(filter).populate("property unit createdBy").sort({ date: -1 });
  res.json(expenses);
});

router.post("/", authenticate, requirePermission("expense:create"), async (req, res) => {
  const { property, unit, type, description, amount, date, receiptHash } = req.body;
  if (!assertCaretakerProperty(req.user, property)) {
    return res.status(403).json({ error: "Caretaker cannot access this property" });
  }
  if (!property || !description || !amount || amount <= 0) {
    return res.status(400).json({ error: "Property, description, and a positive amount are required" });
  }

  if (receiptHash) {
    const duplicate = await Expense.findOne({
      organizationId: req.user.organizationId,
      receiptHash
    });
    if (duplicate) {
      return res.status(409).json({ error: "A duplicate receipt hash was already submitted" });
    }
  }

  if (unit) {
    const scopedUnit = await Unit.findOne({ _id: unit, property });
    if (!scopedUnit) return res.status(400).json({ error: "Unit does not belong to the property" });
  } else {
    const scopedProperty = await Property.findById(property);
    if (!scopedProperty) return res.status(400).json({ error: "Property not found" });
  }

  const expense = await Expense.create({
    organizationId: req.user.organizationId,
    property,
    unit: unit || null,
    type,
    description,
    amount,
    date: date || new Date(),
    createdBy: req.user._id,
    receiptHash: receiptHash || null
  });
  let aiAudit = null;
  try {
    aiAudit = await auditExpense({
      expense_id: String(expense._id),
      amount,
      category: req.body.category || "GENERAL",
      property_location: req.body.propertyLocation || "NAIROBI",
      property_tier: req.body.propertyTier || "MID",
      receipt_image: req.body.receiptImage || null,
      receipt_hash: req.body.receiptHash || null
    });
  } catch (aiError) {
    console.warn("Expense audit unavailable:", aiError.message);
  }

  if (aiAudit) {
    expense.aiAudit = aiAudit;
    await expense.save();
  }

  res.status(201).json({
    expense,
    aiAudit
  });
});

router.delete("/:id", authenticate, requirePermission("expense:delete"), async (req, res) => {
  res.status(403).json({ error: "Expense deletion is not permitted" });
});

export default router;