import mongoose from "mongoose";

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  type: {
    type: String,
    enum: ["AGENCY", "INDEPENDENT_LANDLORD"],
    required: true
  },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  status: {
    type: String,
    enum: ["ACTIVE", "SUSPENDED", "PENDING"],
    default: "ACTIVE"
  },
  isVerified: { type: Boolean, default: false },
  verifiedAt: { type: Date, default: null },
  plan: { type: String, enum: ["FREE", "STARTER", "PRO", "ENTERPRISE"], default: "FREE" },
  settings: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

organizationSchema.index({ status: 1, type: 1 });

export default mongoose.model("Organization", organizationSchema);
