import express from 'express';
import Property from '../models/Property.js';
import Unit from '../models/Unit.js';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth.js'; // import your auth middleware

const router = express.Router();

// GET /api/properties - fetch properties by role
router.get('/', authenticate, async (req, res) => {
  try {
    let properties;
    if (req.user.role === 'admin') {
      properties = await Property.find();
    } else if (req.user.role === 'caretaker') {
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
router.post('/', authenticate, async (req, res) => {
  try {
    const property = new Property(req.body);
    await property.save();
    res.status(201).json(property);
  } catch (err) {
    res.status(400).json({ error: err.message });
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
    if (req.user.role === 'caretaker') {
      const property = await Property.findOne({ _id: propertyObjId, caretaker: req.user._id });
      if (!property) {
        return res.status(403).json({ error: 'You do not manage this property' });
      }
    }

    const units = await Unit.find({
      property: propertyObjId,
      isOccupied: false
    });
    res.json({ units });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/properties/:id - update a property by id
router.put('/:id', authenticate, async (req, res) => {
  try {
    const property = await Property.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json(property);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/properties/:id - delete a property by id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const property = await Property.findByIdAndDelete(req.params.id);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json({ message: 'Property deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/properties/:propertyId/units/:unitId/allocate
// Allocate a tenant to a unit and set isOccupied true
router.put('/:propertyId/units/:unitId/allocate', authenticate, async (req, res) => {
  try {
    const { tenantId } = req.body;
    const { unitId, propertyId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(propertyId) || !mongoose.Types.ObjectId.isValid(unitId)) {
      return res.status(400).json({ error: 'Invalid propertyId or unitId' });
    }
    const unit = await Unit.findOneAndUpdate(
      { _id: unitId, property: propertyId },
      { tenant: tenantId, isOccupied: true, updatedAt: new Date() },
      { new: true }
    );
    if (!unit) return res.status(404).json({ error: 'Unit not found for this property' });
    res.json({ message: 'Tenant allocated and unit marked as occupied', unit });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;