import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Repair", "Upgrade", "Utility", "Other"] },
    description: String,
    amount: Number,
    date: { type: Date, default: Date.now },
    unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.model("Expense", expenseSchema);