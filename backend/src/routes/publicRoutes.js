import express from "express";
import mongoose from "mongoose";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";
import Organization from "../models/Organization.js";
import Lead from "../models/Lead.js";
import { runAsSystem } from "../utils/tenantScope.js";

const router = express.Router();

router.get("/cities", async (_req, res) => {
  await runAsSystem(async () => {
    try {
      const cities = await Property.distinct("city", {
        $or: [{ publicListing: true }, { isPublicListed: true }],
        city: { $nin: ["", null] }
      });
      res.json({ cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b)) });
    } catch (error) {
      console.error("Public cities error:", error);
      res.status(500).json({ error: "Could not load cities" });
    }
  });
});

router.get("/properties", async (req, res) => {
  await runAsSystem(async () => {
    try {
      const propertyFilter = { $or: [{ publicListing: true }, { isPublicListed: true }] };
      if (req.query.city) propertyFilter.city = String(req.query.city).trim();

      const properties = await Property.find(propertyFilter).lean();
      const listableOrganizations = await Organization.find({
        _id: { $in: properties.map(property => property.organizationId) },
        status: { $in: ["ACTIVE", "PENDING"] }
      }).select("_id isVerified").lean();
      const activeOrgById = new Map(listableOrganizations.map(organization => [
        String(organization._id),
        Boolean(organization.isVerified)
      ]));
      const activeProperties = properties.filter(property =>
        activeOrgById.has(String(property.organizationId))
      );

      const unitFilter = {
        property: { $in: activeProperties.map(property => property._id) },
        status: "VACANT",
        isOccupied: false
      };
      const units = (await Unit.find(unitFilter).lean()).filter(unit => {
        const rent = Number(unit.monthlyRent ?? unit.rentAmount);
        if (req.query.maxRent && (!Number.isFinite(rent) || rent > Number(req.query.maxRent))) return false;
        if (req.query.unitType && req.query.unitType !== "All") {
          const typeBedrooms = { Bedsitter: 0, "1-Bed": 1, "2-Bed": 2, "3-Bed": 3 };
          if (Object.prototype.hasOwnProperty.call(typeBedrooms, req.query.unitType) &&
            Number(unit.bedrooms || 0) !== typeBedrooms[req.query.unitType]) return false;
        }
        return true;
      });

      const unitsByProperty = new Map();
      for (const unit of units) {
        const key = String(unit.property);
        unitsByProperty.set(key, [...(unitsByProperty.get(key) || []), unit]);
      }

      res.json({
        properties: activeProperties.map(property => {
          const propertyUnits = unitsByProperty.get(String(property._id)) || [];
          return {
            ...property,
            coverImage: property.coverImage || null,
            gallery: property.gallery || [],
            verifiedOwner: activeOrgById.get(String(property.organizationId)),
            vacantUnitCount: propertyUnits.length,
            units: propertyUnits.map(unit => ({
              id: unit._id,
              number: unit.number,
              bedrooms: unit.bedrooms,
              bathrooms: unit.bathrooms,
              rent: unit.monthlyRent ?? (unit.rentAmount ? Number(unit.rentAmount) : null),
              description: unit.listingDescription || unit.description,
              status: unit.status
            }))
          };
        }).filter(property => property.vacantUnitCount > 0)
      });
    } catch (error) {
      console.error("Public properties error:", error);
      res.status(500).json({ error: "Could not load properties" });
    }
  });
});

router.post("/inquiries", async (req, res) => {
  await runAsSystem(async () => {
    try {
      const { propertyId, unitId, name, email, phone, requestType, message, preferredDate } = req.body;
      if (!propertyId || !unitId || !name || !email || !phone) {
        return res.status(400).json({ error: "Name, email, phone, property, and unit are required" });
      }
      if (!mongoose.Types.ObjectId.isValid(propertyId) || !mongoose.Types.ObjectId.isValid(unitId)) {
        return res.status(400).json({ error: "Invalid property or unit" });
      }

      const property = await Property.findOne({
        _id: propertyId,
        $or: [{ publicListing: true }, { isPublicListed: true }]
      });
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
      console.error("Public inquiry error:", error);
      res.status(500).json({ error: "Could not submit your inquiry" });
    }
  });
});

export default router;
