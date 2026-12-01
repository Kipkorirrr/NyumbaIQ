import express from "express";
import { authenticate } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";
import Maintenance from "../models/MaintenanceRequest.js";
import ModelFeedback from "../models/ModelFeedback.js";
import User from "../models/User.js";
import {
  auditExpense,
  predictDefault,
  retrainModel,
  submitModelFeedback,
  triageMaintenance,
  getAiHealth
} from "../services/aiClient.js";

const router = express.Router();

router.get("/health", authenticate, async (_req, res) => {
  try {
    res.json(await getAiHealth());
  } catch (error) {
    res.status(503).json({ status: "unavailable", error: "AI service unavailable" });
  }
});

router.post("/triage-maintenance", authenticate, requirePermission("maintenance:read"), async (req, res) => {
  try {
    res.json(await triageMaintenance(req.body));
  } catch (error) {
    res.status(502).json({ error: "AI maintenance triage unavailable" });
  }
});

router.post("/audit-expense", authenticate, requirePermission("expense:create"), async (req, res) => {
  try {
    const result = await auditExpense(req.body);
    res.json(result);
  } catch (error) {
    console.error("Expense audit service error:", error.message);
    res.status(502).json({ error: "AI audit service unavailable" });
  }
});

router.post("/predict-default", authenticate, requirePermission("tenant:read"), async (req, res) => {
  try {
    const result = await predictDefault(req.body);
    res.json(result);
  } catch (error) {
    console.error("Delinquency prediction service error:", error.message);
    res.status(502).json({ error: "AI prediction service unavailable" });
  }
});

router.post("/retrain", authenticate, requirePermission("organization:*"), async (req, res) => {
  try {
    const result = await retrainModel({
      organization_id: String(req.user.organizationId),
      model_name: req.body.modelName || "delinquency"
    });
    res.json(result);
  } catch (error) {
    console.error("Model retrain service error:", error.message);
    res.status(502).json({ error: "AI retrain service unavailable" });
  }
});

router.post("/feedback", authenticate, requirePermission("tenant:read"), async (req, res) => {
  try {
    const { tenantId, expenseId, maintenanceId, label, prediction, reason, modelName } = req.body;
    const targetType = req.body.targetType || "TENANT_RISK";
    const targetIds = { TENANT_RISK: tenantId, EXPENSE_ANOMALY: expenseId, MAINTENANCE_TRIAGE: maintenanceId };
    const targetId = targetIds[targetType];
    if (!targetId || !mongoose.isValidObjectId(targetId) ||
      !["TENANT_RISK", "EXPENSE_ANOMALY", "MAINTENANCE_TRIAGE"].includes(targetType) ||
      !["VALID_FLAG", "DISMISS"].includes(label)) {
      return res.status(400).json({ error: "A valid insight target and feedback label are required" });
    }
    if (typeof prediction !== "number" || prediction < 0 || prediction > 1) {
      return res.status(400).json({ error: "prediction must be between 0 and 1" });
    }

    let expenseToDismiss = null;
    if (targetType === "TENANT_RISK") {
      const tenant = await User.findOne({ _id: tenantId, role: { $in: ["TENANT", "tenant"] } }).select("_id");
      if (!tenant) return res.status(404).json({ error: "Tenant not found" });
    } else if (targetType === "EXPENSE_ANOMALY") {
      const expense = await Expense.findById(expenseId);
      if (!expense) return res.status(404).json({ error: "Expense not found" });
      if (label === "DISMISS") expenseToDismiss = expense;
    } else if (targetType === "MAINTENANCE_TRIAGE") {
      const maintenance = await Maintenance.findById(maintenanceId);
      if (!maintenance) return res.status(404).json({ error: "Maintenance request not found" });
    }

    const feedback = await ModelFeedback.create({
      organizationId: req.user.organizationId,
      targetType,
      tenantId: targetType === "TENANT_RISK" ? tenantId : null,
      expenseId: targetType === "EXPENSE_ANOMALY" ? expenseId : null,
      maintenanceId: targetType === "MAINTENANCE_TRIAGE" ? maintenanceId : null,
      modelName: modelName || (targetType === "TENANT_RISK" ? "delinquency" : targetType.toLowerCase()),
      label,
      prediction,
      reason: reason || null,
      reviewedBy: req.user._id
    });

    if (expenseToDismiss) {
      expenseToDismiss.reviewStatus = "DISMISSED";
      await expenseToDismiss.save();
    }

    if (targetType === "TENANT_RISK") {
      await submitModelFeedback({
        tenant_id: tenantId,
        organization_id: String(req.user.organizationId),
        model_name: modelName || "delinquency",
        label,
        prediction,
        reason: reason || null
      }).catch((error) => console.warn("AI feedback bridge unavailable:", error.message));
    }

    res.status(201).json(feedback);
  } catch (error) {
    console.error("Model feedback error:", error);
    res.status(500).json({ error: "Failed to record model feedback" });
  }
});

export default router;
