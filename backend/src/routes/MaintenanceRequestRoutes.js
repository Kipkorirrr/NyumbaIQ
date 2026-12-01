import express from "express";
import MaintenanceRequest from "../models/MaintenanceRequest.js";
import { authenticate } from "../middleware/auth.js";
import Tenant from "../models/Tenant.js";
import { requirePermission, getCaretakerPropertyIds, assertCaretakerProperty } from "../middleware/rbac.js";
import User from "../models/User.js";
import Notice from "../models/Notice.js";
import { triageMaintenance } from "../services/aiClient.js";
import { sendEmail } from "../services/notificationService.js";
import { createUploadMiddleware } from "../services/storageService.js";

const router = express.Router();
const upload = createUploadMiddleware("maintenance", "photos", 5);

/** 🔧 Tenant submits a maintenance request with optional images */
router.post("/", authenticate, requirePermission("maintenance:self"), upload, async (req, res) => {
  if (!["tenant", "TENANT"].includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });

  try {
    const tenant = await Tenant.findOne({ user: req.user._id });
    if (!tenant) return res.status(404).json({ error: "Tenant not found" });

    const { description } = req.body;
    if (!description) return res.status(400).json({ error: "Description required" });

    const photoPaths = req.files?.map(file =>
      `/uploads/maintenance/${encodeURIComponent(file.filename)}`.replace(/\\/g, "/")
    ) || [];

    const request = await MaintenanceRequest.create({
      tenant: req.user._id,
      organizationId: req.user.organizationId,
      unit: tenant.unitId,
      property: tenant.propertyId,
      description,
      photos: photoPaths
    });

    try {
      const triage = await triageMaintenance({
        maintenance_id: String(request._id),
        description,
        photo_path: photoPaths[0] || null
      });
      request.aiCategory = triage.category;
      request.aiSeverityScore = triage.severityScore;
      request.aiUrgencyLevel = triage.urgencyLevel;
      request.aiEstimatedCostRangeKES = triage.estimatedCostRangeKES;
      request.aiReasons = triage.reasons;
      request.priority = triage.urgencyLevel === "CRITICAL" ? "URGENT" : "NORMAL";
      await request.save();

      if (triage.urgencyLevel === "CRITICAL") {
        await Notice.create({
          organizationId: req.user.organizationId,
          content: `Urgent maintenance request: ${description}`,
          sender: "NyumbaIQ AI",
          property: tenant.propertyId
        });

        const owner = await User.findOne({
          organizationId: req.user.organizationId,
          role: { $in: ["ORG_OWNER", "admin"] }
        });
        if (owner?.email) {
          await sendEmail(
            owner.email,
            "URGENT: Critical maintenance priority",
            `<p>A critical maintenance issue was reported.</p><p>${description}</p>`
          );
        }
      }
    } catch (aiError) {
      console.warn("Maintenance triage unavailable:", aiError.message);
    }

    res.status(201).json(request);
  } catch (err) {
    console.error("Maintenance request error:", err);
    res.status(500).json({ error: "Error submitting maintenance request" });
  }
});

/** 🧹 Get all maintenance requests — admin or caretaker */
router.get("/", authenticate, requirePermission("maintenance:read"), async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN", "caretaker", "CARETAKER"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    let filter = {};
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      filter.property = { $in: getCaretakerPropertyIds(req.user) };
    }

    const requests = await MaintenanceRequest.find(filter)
      .populate("tenant", "name email")
      .populate("unit", "number")
      .populate("property", "name")
      .sort({ createdAt: -1 });

    res.json({ requests });
  } catch (err) {
    console.error("Fetch maintenance error:", err);
    res.status(500).json({ error: "Error fetching maintenance requests" });
  }
});

/** ✅ Mark maintenance as completed — admin or caretaker */
router.patch("/:id/resolve", authenticate, requirePermission("maintenance:resolve"), async (req, res) => {
  if (!["admin", "ORG_OWNER", "SUPER_ADMIN", "caretaker", "CARETAKER"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: "Request not found" });
    if (!assertCaretakerProperty(req.user, request.property)) {
      return res.status(403).json({ error: "Maintenance request outside assigned properties" });
    }

    request.status = "completed";
    request.resolvedBy = req.user._id;
    request.resolvedAt = new Date();
    await request.save();

    res.json({ message: "Marked as completed", request });
  } catch (err) {
    console.error("Resolve request error:", err);
    res.status(500).json({ error: "Error marking request as completed" });
  }
});

export default router;