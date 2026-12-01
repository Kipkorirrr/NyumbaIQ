import express from 'express';
import Property from '../models/Property.js';
import Unit from '../models/Unit.js';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth.js'; // import your auth middleware
import { requirePermission, assertCaretakerProperty } from '../middleware/rbac.js';
import { createPropertyUploadMiddleware, getPublicFileUrl } from "../services/storageService.js";

const router = express.Router();
const propertyUpload = createPropertyUploadMiddleware();

// GET /api/properties - fetch properties by role
router.get('/', authenticate, async (req, res) => {
  try {
    let properties;
    if (["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
      properties = await Property.find();
    } else if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      properties = await Property.find({ caretaker: req.user._id });
    } else {
      properties = [];
    }
    res.json({ properties });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/properties - create a new property
router.post('/', authenticate, propertyUpload, async (req, res) => {
  let session;
  try {
    if (req.user.role !== "ORG_OWNER") {
      return res.status(403).json({ error: "Only landlords can create properties" });
    }
    const unitCount = req.body.unitCount === undefined ? 0 : Number(req.body.unitCount);
    const monthlyRent = Number(req.body.monthlyRent);
    const unitType = req.body.unitType;
    const validUnitTypes = ["Bedsitter", "1-Bed", "2-Bed", "3-Bed"];
    if (!Number.isInteger(unitCount) || unitCount < 0 || unitCount > 100) {
      return res.status(400).json({ error: "Unit count must be between 0 and 100" });
    }
    if (unitCount && (!validUnitTypes.includes(unitType) || !Number.isFinite(monthlyRent) || monthlyRent <= 0)) {
      return res.status(400).json({ error: "A valid unit type and monthly rent are required to generate units" });
    }

    let amenities = [];
    if (req.body.amenities) {
      amenities = Array.isArray(req.body.amenities) ? req.body.amenities : JSON.parse(req.body.amenities);
      if (!Array.isArray(amenities) || amenities.some(amenity => typeof amenity !== "string")) {
        return res.status(400).json({ error: "Amenities must be a list of strings" });
      }
    }
    const cover = req.files?.coverImage?.[0];
    const gallery = req.files?.gallery || [];
    const property = new Property({
      name: req.body.name,
      address: req.body.address || req.body.neighborhood || "",
      city: req.body.city || "",
      description: req.body.description || "",
      whatsappNumber: req.body.whatsappNumber || "",
      amenities,
      location: {
        latitude: req.body.latitude ? Number(req.body.latitude) : null,
        longitude: req.body.longitude ? Number(req.body.longitude) : null
      },
      publicListing: true,
      isPublicListed: true,
      organizationId: req.user.organizationId,
      coverImage: cover ? getPublicFileUrl("properties", cover.filename) : (req.body.coverImage || null),
      gallery: gallery.length
        ? gallery.map(file => getPublicFileUrl("properties", file.filename))
        : []
    });
    session = await mongoose.startSession();
    session.startTransaction();
    await property.save({ session });

    if (unitCount > 0) {
      const bedrooms = { Bedsitter: 0, "1-Bed": 1, "2-Bed": 2, "3-Bed": 3 }[unitType];
      await Unit.insertMany(
        Array.from({ length: unitCount }, (_value, index) => ({
          organizationId: req.user.organizationId,
          property: property._id,
          number: `${unitType}-${String(index + 1).padStart(3, "0")}`,
          unitType,
          bedrooms,
          monthlyRent,
          rentAmount: String(monthlyRent),
          isOccupied: false,
          status: "VACANT"
        })),
        { session }
      );
    }
    await session.commitTransaction();
    res.status(201).json(property);
  } catch (err) {
    if (session?.inTransaction()) await session.abortTransaction();
    res.status(400).json({ error: err.message });
  } finally {
    if (session) await session.endSession();
  }
});

// GET /api/properties/:id - fetch a property by id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json(property);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/properties/:propertyId/units/vacant - fetch only unoccupied units for a property
router.get('/:propertyId/units/vacant', authenticate, async (req, res) => {
  try {
    const { propertyId } = req.params;
    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(propertyId)) {
      return res.status(400).json({ error: 'Invalid propertyId' });
    }
    const propertyObjId = new mongoose.Types.ObjectId(propertyId);

    // If caretaker, verify they manage this property
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      const property = await Property.findOne({ _id: propertyObjId, caretaker: req.user._id });
      if (!property) {
        return res.status(403).json({ error: 'You do not manage this property' });
      }
    }

    const units = await Unit.find({
      property: propertyObjId,
      isOccupied: false,
      status: "VACANT"
    });
    res.json({ units });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/properties/:id - update a property by id
router.put('/:id', authenticate, requirePermission("property:update"), propertyUpload, async (req, res) => {
  try {
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      return res.status(403).json({ error: "Caretakers cannot update property configuration" });
    }
    if (!assertCaretakerProperty(req.user, req.params.id)) {
      return res.status(403).json({ error: "Property outside assigned properties" });
    }
    const updates = { ...req.body };
    const cover = req.files?.coverImage?.[0];
    const gallery = req.files?.gallery || [];
    if (cover) updates.coverImage = getPublicFileUrl("properties", cover.filename);
    if (gallery.length) updates.gallery = gallery.map(file => getPublicFileUrl("properties", file.filename));
    const property = await Property.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json(property);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/properties/:id - delete a property by id
router.delete('/:id', authenticate, requirePermission("property:delete"), async (req, res) => {
  try {
    if (["caretaker", "CARETAKER"].includes(req.user.role)) {
      return res.status(403).json({ error: "Caretakers cannot delete properties" });
    }
    const property = await Property.findByIdAndDelete(req.params.id);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json({ message: 'Property deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/properties/:propertyId/units/:unitId/allocate
// Allocate a tenant to a unit and set isOccupied true
router.put('/:propertyId/units/:unitId/allocate', authenticate, requirePermission("tenant:allocate"), async (req, res) => {
  try {
    if (!["admin", "ORG_OWNER", "SUPER_ADMIN"].includes(req.user.role)) {
      return res.status(403).json({ error: "Only organization owners can allocate tenants" });
    }
    const { tenantId } = req.body;
    const { unitId, propertyId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(propertyId) || !mongoose.Types.ObjectId.isValid(unitId)) {
      return res.status(400).json({ error: 'Invalid propertyId or unitId' });
    }
    const unit = await Unit.findOneAndUpdate(
      { _id: unitId, property: propertyId },
      { tenant: tenantId, isOccupied: true, status: "OCCUPIED", updatedAt: new Date() },
      { new: true }
    );
    if (!unit) return res.status(404).json({ error: 'Unit not found for this property' });
    res.json({ message: 'Tenant allocated and unit marked as occupied', unit });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;