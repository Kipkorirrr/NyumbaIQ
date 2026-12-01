import mongoose from "mongoose";
import { tenantIsolationPlugin } from "../plugins/tenantIsolationPlugin.js";

const noticeSchema = new mongoose.Schema({
  content: { type: String, required: true },
  sender: { type: String, required: true },
  property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", default: null },
  createdAt: { type: Date, default: Date.now },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
});

noticeSchema.plugin(tenantIsolationPlugin);
noticeSchema.set("toJSON", {
  virtuals: true,
  transform: (_, ret) => {
    delete ret.__v;
    return ret;
  }
});

export default mongoose.model("Notice", noticeSchema);