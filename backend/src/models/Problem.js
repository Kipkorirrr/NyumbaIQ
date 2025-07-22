import mongoose from "mongoose";

const problemSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
    description: String,
    photo: String, // file path or URL
    status: { type: String, enum: ["Pending", "In Progress", "Resolved"], default: "Pending" },
    notes: String,
    caretaker: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.model("Problem", problemSchema);