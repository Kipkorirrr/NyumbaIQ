import mongoose from "mongoose";

const TenantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String },
  idNumber: { type: String },
  propertyId: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
  unitType: { type: String },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

  vacateNotice: {
    content: { type: String },
    moveOutDate: { type: Date },
    submittedAt: { type: Date }
  }
}, { timestamps: true });

export default mongoose.model("Tenant", TenantSchema);