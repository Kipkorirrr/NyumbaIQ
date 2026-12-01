import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const expenseSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Repair", "Upgrade", "Utility", "Other"] },
    description: String,
    amount: Number,
    date: { type: Date, default: Date.now },
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
    unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    receiptHash: { type: String, default: null },
    aiAudit: {
      isFlagged: { type: Boolean, default: false },
      riskScore: { type: Number, default: null },
      anomalyRatio: { type: Number, default: null },
      reasons: [{ type: String }]
    },
    reviewStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "DISMISSED"],
      default: "PENDING"
    }
  },
  { timestamps: true }
);

expenseSchema.plugin(tenantIsolationPlugin);
expenseSchema.index(
  { organizationId: 1, receiptHash: 1 },
  { unique: true, sparse: true }
);
export default mongoose.model("Expense", expenseSchema);