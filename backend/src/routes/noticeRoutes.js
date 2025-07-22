import express from "express";
import Notice from "../models/Notice.js";
import { authenticate } from "../middleware/auth.js";
import Tenant from "../models/Tenant.js";

const router = express.Router();

// Create a notice (admin or caretaker only)
router.post("/", authenticate, async (req, res) => {
  const { content, property } = req.body;
  const user = req.user;

  if (!content || content.trim() === "") {
    return res.status(400).json({ error: "Notice content is required" });
  }

  let senderLabel = "Landlord";

  if (user.role === "caretaker") {
    senderLabel = user.name || "Caretaker";
    if (!property || !user.property || user.property.toString() !== property) {
      return res.status(403).json({ error: "Unauthorized property access" });
    }
  } else if (user.role !== "admin") {
    return res.status(403).json({ error: "Only admin/caretaker can send notices" });
  }

  const notice = await Notice.create({
    content,
    sender: senderLabel,
    property: property || null
  });

  res.json({ message: "Notice sent successfully!", notice });
});

// Get notices relevant to current user
router.get("/", authenticate, async (req, res) => {
  const user = req.user;

  // Auto-delete notices older than 2 months
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 2);
  await Notice.deleteMany({ createdAt: { $lt: cutoff } });

  let query = {};

  if (user.role === "tenant") {
    const tenant = await Tenant.findOne({ user: user._id });
    if (tenant?.propertyId) {
      query = { $or: [{ property: tenant.propertyId }, { property: null }] };
    } else {
      query = { property: null };
    }
  } else if (user.role === "caretaker") {
    query = { $or: [{ property: user.property }, { property: null }] };
  }

  const notices = await Notice.find(query)
    .populate("property")
    .sort({ createdAt: -1 });

  res.json(notices);
});

// Mark notice as read
router.post("/:id/read", authenticate, async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    if (!notice.readBy?.includes(req.user._id)) {
      notice.readBy.push(req.user._id);
      await notice.save();
    }

    res.json({ message: "Marked as read" });
  } catch (err) {
    console.error("Read notice error:", err);
    res.status(500).json({ error: "Error marking as read" });
  }
});

// Delete notice (admin or tenant who has read it)
router.delete("/:id", authenticate, async (req, res) => {
  const user = req.user;
  const notice = await Notice.findById(req.params.id);

  if (!notice) return res.status(404).json({ error: "Notice not found" });

  if (user.role === "tenant") {
    if (!notice.readBy?.includes(user._id)) {
      return res.status(403).json({ error: "Must read notice before deleting" });
    }
    await Notice.findByIdAndDelete(req.params.id);
    return res.json({ message: "Notice deleted" });
  }

  if (user.role === "admin") {
    await notice.deleteOne();
    return res.json({ message: "Notice deleted" });
  }

  return res.status(403).json({ error: "Unauthorized" });
});

export default router;