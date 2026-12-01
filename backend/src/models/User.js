import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String },
  idNumber: { type: String },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ["admin", "caretaker", "tenant", "SUPER_ADMIN", "ORG_OWNER", "LANDLORD", "CARETAKER", "TENANT"],
    required: true
  },
  verificationStatus: {
    type: String,
    enum: ["PENDING", "VERIFIED", "REJECTED"],
    default: "PENDING"
  },
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
  propertyIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Property" }],
  unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isActive: { type: Boolean, default: true } // Used to revoke login access when vacated
  // Add other fields as needed
});

userSchema.index({ organizationId: 1, email: 1 }, { unique: true });
userSchema.plugin(tenantIsolationPlugin);

export default mongoose.model("User", userSchema);