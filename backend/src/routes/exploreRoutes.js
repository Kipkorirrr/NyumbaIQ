import express from "express";
import mongoose from "mongoose";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";
import Organization from "../models/Organization.js";
import Lead from "../models/Lead.js";
import { runAsSystem } from "../utils/tenantScope.js";

const router = express.Router();

router.get("/units", async (req, res) => {
  return runAsSystem(async () => {
    try {
      const properties = await Property.find({
        publicListing: true
      }).lean();

      const activeOrgIds = await Organization.find({
        _id: { $in: properties.map((property) => property.organizationId) },
        status: "ACTIVE"
      }).distinct("_id");

      const activePropertyIds = properties
        .filter((property) => activeOrgIds.some((id) => String(id) === String(property.organizationId)))
        .map((property) => property._id);

      const filter = {
        property: { $in: activePropertyIds },
        status: "VACANT",
        isOccupied: false
      };

      if (req.query.minRent) filter.monthlyRent = { $gte: Number(req.query.minRent) };
      if (req.query.maxRent) {
        filter.monthlyRent = {
          ...(filter.monthlyRent || {}),
          $lte: Number(req.query.maxRent)
        };
      }
      if (req.query.bedrooms !== undefined && req.query.bedrooms !== "") {
        filter.bedrooms = Number(req.query.bedrooms);
      }

      const units = await Unit.find(filter)
        .populate("property", "name address description location publicListing")
        .sort({ monthlyRent: 1 })
        .lean();

      res.json({
        units: units.map((unit) => ({
          id: unit._id,
          number: unit.number,
          floor: unit.floor,
          description: unit.listingDescription || unit.description,
          bedrooms: unit.bedrooms,
          bathrooms: unit.bathrooms,
          rent: unit.monthlyRent ?? (unit.rentAmount ? Number(unit.rentAmount) : null),
          status: unit.status,
          property: unit.property
        }))
      });
    } catch (error) {
      console.error("Public listing query error:", error);
      res.status(500).json({ error: "Could not load vacant units" });
    }
  });
});

router.post("/leads", async (req, res) => {
  return runAsSystem(async () => {
    try {
      const { propertyId, unitId, name, email, phone, requestType, message, preferredDate } = req.body;
      if (!propertyId || !unitId || !name || !email || !phone) {
        return res.status(400).json({ error: "Name, email, phone, property, and unit are required" });
      }
      if (!mongoose.Types.ObjectId.isValid(propertyId) || !mongoose.Types.ObjectId.isValid(unitId)) {
        return res.status(400).json({ error: "Invalid property or unit" });
      }

      const property = await Property.findOne({ _id: propertyId, publicListing: true });
      if (!property) return res.status(404).json({ error: "Public property listing not found" });

      const unit = await Unit.findOne({
        _id: unitId,
        property: propertyId,
        status: "VACANT",
        isOccupied: false
      });
      if (!unit) return res.status(404).json({ error: "Vacant unit not found" });

      const lead = await Lead.create({
        organizationId: property.organizationId,
        property: propertyId,
        unit: unitId,
        name,
        email,
        phone,
        requestType: ["VIEWING", "APPLICATION"].includes(requestType) ? requestType : "VIEWING",
        message: message || "",
        preferredDate: preferredDate ? new Date(preferredDate) : null,
        status: "NEW"
      });

      res.status(201).json({
        success: true,
        leadId: lead._id,
        message: "Your viewing or application request was submitted"
      });
    } catch (error) {
      console.error("Public lead submission error:", error);
      res.status(500).json({ error: "Could not submit your request" });
    }
  });
});

export default router;
