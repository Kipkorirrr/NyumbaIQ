import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const leadSchema = new mongoose.Schema({
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
  unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", required: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  requestType: { type: String, enum: ["VIEWING", "APPLICATION"], default: "VIEWING" },
  message: { type: String, default: "", trim: true },
  preferredDate: { type: Date, default: null },
  status: { type: String, enum: ["NEW", "CONTACTED", "VIEWING", "CLOSED", "APPROVED", "REJECTED"], default: "NEW" },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true });

leadSchema.plugin(tenantIsolationPlugin);
leadSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
leadSchema.index({ organizationId: 1, property: 1, unit: 1 });

export default mongoose.model("Lead", leadSchema);
