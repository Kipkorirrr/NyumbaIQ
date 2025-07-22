import mongoose from "mongoose";

const maintenanceRequestSchema = new mongoose.Schema({
  tenant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  unit: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Unit",
    required: true
  },
  property: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property",
    required: true
  },
  description: {
    type: String,
    required: true
  },
  photos: [
    {
      type: String
    }
  ],
  status: {
    type: String,
    enum: ["pending", "in progress", "completed"],
    default: "pending"
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  resolvedAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});


maintenanceRequestSchema.index(
  { resolvedAt: 1 },
  { expireAfterSeconds: 0 }
);

export default mongoose.model("MaintenanceRequest", maintenanceRequestSchema);