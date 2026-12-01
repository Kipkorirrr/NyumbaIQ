import express from "express";
import mongoose from "mongoose";
import Notice from "../models/Notice.js";
import { authenticate } from "../middleware/auth.js";
import Tenant from "../models/Tenant.js";
import Property from "../models/Property.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";

const router = express.Router();
const getRoleLabel = role => ({
  ORG_OWNER: "Landlord",
  ADMIN: "Landlord",
  CARETAKER: "Caretaker",
  TENANT: "Tenant",
  SUPER_ADMIN: "Super Admin"
}[String(role || "").toUpperCase()] || role || "Landlord");

function getSenderFields(notice, senderById) {
  const populatedSender = notice.senderId && typeof notice.senderId === "object" && notice.senderId.name
    ? notice.senderId
    : null;
  const senderId = populatedSender?._id || notice.senderId?._id || notice.senderId ||
    (mongoose.Types.ObjectId.isValid(notice.sender) ? notice.sender : null);
  const senderUser = populatedSender || (senderId ? senderById.get(String(senderId)) : null);
  const senderName = senderUser?.name ||
    (mongoose.Types.ObjectId.isValid(notice.sender) ? "Property staff" : notice.sender) ||
    "Landlord";
  return {
    senderName,
    senderRole: getRoleLabel(senderUser?.role || notice.senderRole)
  };
}

// Create a notice (admin or caretaker only)
router.post("/", authenticate, async (req, res) => {
  const { content, property } = req.body;
  const user = req.user;

  if (!content || content.trim() === "") {
    return res.status(400).json({ error: "Notice content is required" });
  }

  let senderLabel = "Landlord";

  if (["caretaker", "CARETAKER"].includes(user.role)) {
    senderLabel = user.name || "Caretaker";
    const assignedPropertyIds = [
      ...(user.propertyIds || []),
      user.property
    ].filter(Boolean).map(String);
    if (!property || !assignedPropertyIds.includes(String(property))) {
      return res.status(403).json({ error: "Unauthorized property access" });
    }
  } else if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(user.role)) {
    return res.status(403).json({ error: "Only admin/caretaker can send notices" });
  }

  try {
    const notice = await Notice.create({
      content,
      sender: senderLabel,
      organizationId: user.organizationId,
      property: property || null
    });
    await Notice.collection.updateOne(
      { _id: notice._id },
      { $set: { senderId: user._id, senderRole: user.role } }
    );
    const populatedNotice = await Notice.findById(notice._id)
      .populate({
        path: "senderId",
        model: User,
        select: "name role",
        strictPopulate: false
      })
      .lean();
    const senderName = user.name || senderLabel;
    const senderRole = getRoleLabel(user.role);
    let notificationWarning = null;
    try {
      const tenantFilter = notice.property
        ? { propertyId: notice.property }
        : { organizationId: user.organizationId };
      const recipientIds = await Tenant.distinct("user", tenantFilter);
      const uniqueRecipientIds = [...new Set(recipientIds.filter(Boolean).map(String))]
        .filter(recipientId => recipientId !== String(user._id));
      if (uniqueRecipientIds.length) {
        await Notification.insertMany(uniqueRecipientIds.map(userId => ({
          userId,
          title: "New property notice",
          body: content.trim(),
          link: "/notices"
        })));
      }
    } catch (notificationError) {
      console.error("Create notice notifications error:", notificationError);
      notificationWarning = "Notice sent, but resident notifications could not be created.";
    }

    res.json({
      message: "Notice sent successfully!",
      notice: { ...(populatedNotice || notice.toObject()), senderId: populatedNotice?.senderId || user._id, senderName, senderRole },
      senderName,
      senderRole,
      notificationWarning
    });
  } catch (error) {
    console.error("Create notice error:", error);
    res.status(500).json({ error: "Failed to send notice" });
  }
});

// Get notices relevant to current user
router.get("/", authenticate, async (req, res) => {
  const user = req.user;

  try {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 2);
    await Notice.deleteMany({ createdAt: { $lt: cutoff } });

    let propertyIds = [];
    if (["tenant", "TENANT"].includes(user.role)) {
      const tenant = await Tenant.findOne({ user: user._id }).select("propertyId");
      if (tenant?.propertyId) propertyIds = [String(tenant.propertyId)];
    } else if (["caretaker", "CARETAKER"].includes(user.role)) {
      const properties = await Property.find({
        $or: [
          { caretaker: user._id },
          { _id: { $in: user.propertyIds || [] } }
        ]
      }).select("_id");
      propertyIds = properties.map(property => String(property._id));
    } else if (["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(user.role)) {
      const properties = await Property.find({}).select("_id");
      propertyIds = properties.map(property => String(property._id));
    } else {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const notices = await Notice.find({ property: { $in: propertyIds } })
      .populate("property")
      .populate({
        path: "senderId",
        model: User,
        select: "name role",
        strictPopulate: false
      })
      .sort({ createdAt: -1 })
      .lean();
    const senderIds = notices
      .map(notice => notice.senderId?._id || notice.senderId ||
        (mongoose.Types.ObjectId.isValid(notice.sender) ? notice.sender : null))
      .filter(Boolean);
    const senderUsers = senderIds.length
      ? await User.find({ _id: { $in: senderIds } }).select("name role").lean()
      : [];
    const senderById = new Map(senderUsers.map(sender => [String(sender._id), sender]));

    res.json(notices.map(notice => ({
      ...notice,
      ...getSenderFields(notice, senderById)
    })));
  } catch (error) {
    console.error("Fetch notices error:", error);
    res.status(500).json({ error: "Could not fetch notices" });
  }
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

  if (["tenant", "TENANT"].includes(user.role)) {
    if (!notice.readBy?.includes(user._id)) {
      return res.status(403).json({ error: "Must read notice before deleting" });
    }
    await Notice.findByIdAndDelete(req.params.id);
    return res.json({ message: "Notice deleted" });
  }

  if (["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(user.role)) {
    await notice.deleteOne();
    return res.json({ message: "Notice deleted" });
  }

  return res.status(403).json({ error: "Unauthorized" });
});

export default router;