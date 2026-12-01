import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const modelFeedbackSchema = new mongoose.Schema({
  targetType: {
    type: String,
    enum: ["TENANT_RISK", "EXPENSE_ANOMALY", "MAINTENANCE_TRIAGE"],
    default: "TENANT_RISK"
  },
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  expenseId: { type: mongoose.Schema.Types.ObjectId, ref: "Expense", default: null },
  maintenanceId: { type: mongoose.Schema.Types.ObjectId, ref: "MaintenanceRequest", default: null },
  modelName: { type: String, default: "delinquency" },
  label: { type: String, enum: ["VALID_FLAG", "DISMISS"], required: true },
  prediction: { type: Number, min: 0, max: 1, required: true },
  reason: { type: String, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  retrainingStatus: {
    type: String,
    enum: ["PENDING", "INCLUDED", "SKIPPED"],
    default: "PENDING"
  }
}, { timestamps: true });

modelFeedbackSchema.plugin(tenantIsolationPlugin);
modelFeedbackSchema.index({ organizationId: 1, modelName: 1, label: 1, createdAt: -1 });

export default mongoose.model("ModelFeedback", modelFeedbackSchema);
