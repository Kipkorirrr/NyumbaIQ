import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const TenantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String },
  password: { type: String, select: false },
  idNumber: { type: String },
  propertyId: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
  unitType: { type: String },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  rentAmount: { type: Number, default: 0 },
  depositRequired: { type: Number, default: 0 },
  depositPaid: { type: Number, default: 0 },
  depositStatus: {
    type: String,
    enum: ["UNPAID", "HELD", "REFUNDED"],
    default: "UNPAID"
  },
  leasePeriod: { type: String, default: "" },
  paymentStatus: { type: String, default: "Pending" },
  tenancyStatus: { type: String, enum: ["ACTIVE", "ENDED"], default: "ACTIVE" },
  leaseEndedAt: { type: Date, default: null },

  vacateNotice: {
    content: { type: String },
    moveOutDate: { type: Date },
    submittedAt: { type: Date }
  }
}, { timestamps: true });

TenantSchema.index({ organizationId: 1, email: 1 }, { unique: true });
TenantSchema.plugin(tenantIsolationPlugin);
export default mongoose.model("Tenant", TenantSchema);