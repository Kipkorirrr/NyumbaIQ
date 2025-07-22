import mongoose from "mongoose";

const UnitSchema = new mongoose.Schema({
  number: { type: String, required: true, trim: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isOccupied: { type: Boolean, default: false },
  floor: { type: String, default: '', trim: true },
  description: { type: String, default: '', trim: true },
  // Optional: Add these fields to support dashboard overview
  leasePeriod: { type: String, default: "" },
  rentAmount: { type: String, default: "" },
  paymentStatus: { type: String, default: "" },
}, { timestamps: true });

const Unit = mongoose.model('Unit', UnitSchema);
export default Unit;