import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const maintenanceRequestSchema = new mongoose.Schema({
  tenant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  unit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Unit",
    required: true
  },
  property: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property",
    required: true
  },
  description: {
    type: String,
    required: true
  },
  photos: [
    {
      type: String
    }
  ],
  aiCategory: { type: String, default: null },
  aiSeverityScore: { type: Number, min: 1, max: 10, default: null },
  aiUrgencyLevel: { type: String, enum: ["LOW", "MEDIUM", "CRITICAL"], default: null },
  aiEstimatedCostRangeKES: [{ type: Number }],
  aiReasons: [{ type: String }],
  priority: { type: String, enum: ["NORMAL", "URGENT"], default: "NORMAL" },
  status: {
    type: String,
    enum: ["pending", "in progress", "completed"],
    default: "pending"
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  resolvedAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});


maintenanceRequestSchema.plugin(tenantIsolationPlugin);
maintenanceRequestSchema.index(
  { resolvedAt: 1 },
  { expireAfterSeconds: 0 }
);

export default mongoose.model("MaintenanceRequest", maintenanceRequestSchema);