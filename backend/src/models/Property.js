import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const unitMixSchema = new mongoose.Schema({
  unitType: { type: String, required: true, trim: true },
  count: { type: Number, required: true, min: 1 },
  monthlyRent: { type: Number, required: true, min: 0 }
}, { _id: false });

const PropertySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  address: { type: String, default: '', trim: true },
  city: { type: String, default: '', trim: true },
  coverImage: { type: String, default: null },
  gallery: [{ type: String, default: [] }],
  whatsappNumber: { type: String, default: "", trim: true },
  amenities: [{ type: String }],
  unitMix: { type: [unitMixSchema], default: [] },
  // caretakers should reference the User model, not a Caretaker model unless you have a separate "Caretaker" collection.
  caretaker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  description: { type: String, default: '', trim: true },
  publicListing: { type: Boolean, default: false },
  isPublicListed: { type: Boolean, default: false },
  location: {
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null }
  },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

PropertySchema.index({ organizationId: 1, name: 1 }, { unique: true });
PropertySchema.plugin(tenantIsolationPlugin);
const Property = mongoose.model('Property', PropertySchema);
export default Property;