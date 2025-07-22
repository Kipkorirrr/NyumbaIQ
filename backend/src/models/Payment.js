import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  tenant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit", required: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
  amount: { type: Number, required: true },
  month: { type: String, required: true }, // e.g., "2025-06"
  type: {
    type: String,
    enum: ["rent", "water", "maintenance", "other"],
    default: "rent"
  },
  receiptUrl: { type: String },
  status: {
    type: String,
    enum: ["pending", "completed"],
    default: "pending"
  }
}, { timestamps: true });

const Payment = mongoose.model("Payment", paymentSchema);
export { Payment };