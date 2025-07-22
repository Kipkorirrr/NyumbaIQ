import express from "express";
import MaintenanceRequest from "../models/MaintenanceRequest.js";
import { authenticate } from "../middleware/auth.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import Tenant from "../models/Tenant.js";

const router = express.Router();

// 📁 Ensure the uploads directory exists
const uploadDir = "uploads/maintenance/";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 🎞️ Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const base = path.basename(file.originalname, ext).replace(/\s+/g, "_");
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${ext}`);
  }
});
const upload = multer({ storage });

/** 🔧 Tenant submits a maintenance request with optional images */
router.post("/", authenticate, upload.array("photos", 5), async (req, res) => {
  if (req.user.role !== "tenant") return res.status(403).json({ error: "Forbidden" });

  try {
    const tenant = await Tenant.findOne({ user: req.user._id });
    if (!tenant) return res.status(404).json({ error: "Tenant not found" });

    const { description } = req.body;
    if (!description) return res.status(400).json({ error: "Description required" });

    const photoPaths = req.files?.map(file => file.path.replace(/\\/g, "/")) || [];

    const request = await MaintenanceRequest.create({
      tenant: req.user._id,
      unit: tenant.unitId,
      property: tenant.propertyId,
      description,
      photos: photoPaths
    });

    res.status(201).json(request);
  } catch (err) {
    console.error("Maintenance request error:", err);
    res.status(500).json({ error: "Error submitting maintenance request" });
  }
});

/** 🧹 Get all maintenance requests — admin or caretaker */
router.get("/", authenticate, async (req, res) => {
  if (!["admin", "caretaker"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    let filter = {};
    if (req.user.role === "caretaker") {
      filter.property = req.user.property;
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
router.patch("/:id/resolve", authenticate, async (req, res) => {
  if (!["admin", "caretaker"].includes(req.user.role)) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  try {
    const request = await MaintenanceRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: "Request not found" });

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