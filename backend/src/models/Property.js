import mongoose from "mongoose";

const PropertySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  address: { type: String, default: '', trim: true },
  // caretakers should reference the User model, not a Caretaker model unless you have a separate "Caretaker" collection.
  caretaker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  description: { type: String, default: '', trim: true },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

const Property = mongoose.model('Property', PropertySchema);
export default Property;