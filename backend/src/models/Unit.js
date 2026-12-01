import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const UnitSchema = new mongoose.Schema({
  number: { type: String, required: true, trim: true },
  unitType: {
    type: String,
    enum: ["Bedsitter", "1-Bed", "2-Bed", "3-Bed", "studio", "1B", "2B", "3B"],
    default: null
  },
  property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isOccupied: { type: Boolean, default: false },
  floor: { type: String, default: '', trim: true },
  description: { type: String, default: '', trim: true },
  // Optional: Add these fields to support dashboard overview
  leasePeriod: { type: String, default: "" },
  rentAmount: { type: String, default: "" },
  paymentStatus: { type: String, default: "" },
  status: {
    type: String,
    enum: ["VACANT", "OCCUPIED", "MAINTENANCE"],
    default: "VACANT"
  },
  bedrooms: { type: Number, min: 0, default: 0 },
  bathrooms: { type: Number, min: 0, default: 0 },
  monthlyRent: { type: Number, min: 0, default: null },
  listingDescription: { type: String, default: "", trim: true },
}, { timestamps: true });

UnitSchema.index({ organizationId: 1, property: 1, number: 1 }, { unique: true });
UnitSchema.plugin(tenantIsolationPlugin);
const Unit = mongoose.model('Unit', UnitSchema);
export default Unit;