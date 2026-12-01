import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const paymentCategories = ["RENT", "DEPOSIT", "WATER", "ELECTRICITY", "GARBAGE", "OTHER"];

const paymentItemSchema = new mongoose.Schema({
  category: { type: String, enum: paymentCategories, required: true },
  description: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0.01 }
}, { _id: false });

const paymentSchema = new mongoose.Schema({
  tenant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", required: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
  amount: { type: Number, required: true },
  items: { type: [paymentItemSchema], default: [] },
  paymentCategory: {
    type: String,
    enum: [...paymentCategories, "BUNDLED"],
    default: null
  },
  totalAmount: { type: Number, min: 0, default: 0 },
  manualProofReference: { type: String, trim: true, default: null },
  paymentMethod: { type: String, enum: ["mpesa", "manual"], default: "mpesa" },
  month: { type: String, required: true }, // e.g., "2025-06"
  type: {
    type: String,
    enum: ["rent", "water", "maintenance", "other"],
    default: "rent"
  },
  receiptUrl: { type: String },
  checkoutRequestId: { type: String, default: null },
  merchantRequestId: { type: String, default: null },
  mpesaReceiptNumber: { type: String, uppercase: true, trim: true, unique: true, sparse: true },
  mpesaPhoneNumber: { type: String, default: null },
  rawSmsText: { type: String, default: null },
  proofImageUrl: { type: String, default: null },
  rejectionReason: { type: String, default: null },
  mpesaResultCode: { type: Number, default: null },
  mpesaResultDescription: { type: String, default: null },
  receiptVerificationHash: { type: String, default: null },
  verifiedAt: { type: Date, default: null },
  callbackPayload: { type: mongoose.Schema.Types.Mixed, default: null },
  reconciliationAttempts: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ["pending", "completed", "failed", "cancelled", "PENDING_APPROVAL", "rejected"],
    default: "pending"
  }
}, { timestamps: true });

paymentSchema.pre("validate", function () {
  if (this.items?.length) {
    this.totalAmount = this.items.reduce((total, item) => total + item.amount, 0);
    this.amount = this.totalAmount;
    this.paymentCategory = this.items.length > 1 ? "BUNDLED" : this.items[0].category;
  } else if (!this.totalAmount) {
    this.totalAmount = this.amount;
  }
});

paymentSchema.plugin(tenantIsolationPlugin);
paymentSchema.index(
  { organizationId: 1, checkoutRequestId: 1 },
  { unique: true, sparse: true }
);
paymentSchema.index(
  { organizationId: 1, mpesaReceiptNumber: 1 },
  { unique: true, sparse: true }
);
const Payment = mongoose.model("Payment", paymentSchema);
export { Payment };