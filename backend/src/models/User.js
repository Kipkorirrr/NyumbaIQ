import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String },
  idNumber: { type: String },
  password: { type: String, required: true },
  role: { type: String, enum: ["admin", "caretaker", "tenant"], required: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
  unit: { type: mongoose.Schema.Types.ObjectId, ref: "Unit" },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isActive: { type: Boolean, default: true } // Used to revoke login access when vacated
  // Add other fields as needed
});

export default mongoose.model("User", userSchema);