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
  paymentConfig: {
    channel: {
      type: String,
      enum: ["MPESA_PAYBILL", "MPESA_TILL", "MPESA_PHONE", "BANK_TRANSFER"],
      default: "MPESA_PAYBILL"
    },
    accountNumber: { type: String, trim: true, default: "" },
    accountName: { type: String, trim: true, default: "" },
    kraPin: { type: String, trim: true, default: "" },
    caretakerCanApprovePayments: { type: Boolean, default: false }
  },
  settings: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

organizationSchema.index({ status: 1, type: 1 });

export default mongoose.model("Organization", organizationSchema);
