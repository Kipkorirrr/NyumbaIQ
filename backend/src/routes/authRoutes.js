import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Tenant from "../models/Tenant.js";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = express.Router();

// POST /api/auth/login - Authenticate user
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email })
      .populate("property")
      .populate("unit");
    if (!user || !user.isActive) {
      console.log(`Login failed: User not found or inactive for email ${email}`);
      return res.status(400).json({ message: "Invalid credentials." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log(`Login failed: Password mismatch for email ${email}`);
      return res.status(400).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );
    console.log(`Login successful: User ${user._id}, Role ${user.role}, Token ID ${user._id}`);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        property: user.property
          ? {
              id: user.property._id,
              name: user.property.name,
            }
          : null,
        unit: user.unit
          ? {
              id: user.unit._id,
              number: user.unit.number,
            }
          : null,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error during login." });
  }
});

// ADMIN: Register caretaker (only one per property)
router.post("/create-caretaker", authenticate, requireRole("admin"), async (req, res) => {
  try {
    const { name, email, phone, password, propertyId } = req.body;

    const property = await Property.findById(propertyId);
    if (!property) return res.status(400).json({ message: "Property not found." });

    if (property.caretaker) {
      return res.status(400).json({ message: "This property already has a caretaker." });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: "Caretaker already exists." });

    const caretaker = new User({
      name,
      email,
      phone,
      password: await bcrypt.hash(password, 10),
      role: "caretaker",
      property: propertyId,
      assignedBy: req.user._id,
    });
    await caretaker.save();

    property.caretaker = caretaker._id;
    await property.save();

    res.status(201).json({ message: "Caretaker created" });
  } catch (err) {
    console.error("Create caretaker error:", err);
    res.status(500).json({ message: "Server error during caretaker creation." });
  }
});

// ADMIN or CARETAKER: Register tenant (creates both User and Tenant docs)
router.post(
  "/create-tenant",
  authenticate,
  requireRole("admin", "caretaker"),
  async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const { name, email, phone, idNumber, password, unitId, propertyId, unitType, leasePeriod, rentAmount, paymentStatus } = req.body;

      const allowedTypes = ["1B", "2B", "3B", "studio"];
      if (!allowedTypes.includes(unitType)) {
        throw new Error("Invalid unit type.");
      }

      const property = await Property.findById(propertyId).session(session);
      if (!property) throw new Error("Property not found.");

      const unit = await Unit.findById(unitId).session(session);
      if (!unit) throw new Error("Unit not found.");
      if (String(unit.property) !== String(propertyId)) {
        throw new Error("Unit does not belong to the specified property.");
      }

      if (unit.isOccupied || unit.tenant) {
        throw new Error("Unit already occupied.");
      }

      if (
        req.user.role === "caretaker" &&
        String(req.user.property) !== String(propertyId)
      ) {
        throw new Error("Caretakers can only add tenants to their assigned property.");
      }

      const unitsInProperty = await Unit.countDocuments({ property: propertyId });
      if (unitsInProperty > 100) {
        throw new Error("Maximum units per property reached.");
      }

      const existingTenantUser = await User.findOne({ email }).session(session);
      if (existingTenantUser) throw new Error("Tenant already exists.");

      const existingTenant = await Tenant.findOne({ email }).session(session);
      if (existingTenant) throw new Error("Tenant already exists in tenants collection.");

      const tenantUser = new User({
        name,
        email,
        phone,
        idNumber,
        password: await bcrypt.hash(password, 10),
        role: "tenant",
        property: propertyId,
        unit: unitId,
        assignedBy: req.user._id,
        isActive: true,
      });
      await tenantUser.save({ session });
      console.log(`User created: ID ${tenantUser._id}, Email ${email}`);

      const tenantDoc = new Tenant({
        user: tenantUser._id,
        name,
        email,
        phone,
        idNumber,
        propertyId,
        unitId,
        unitType,
        leasePeriod: leasePeriod || "",
        rentAmount: parseFloat(rentAmount) || 0,
        paymentStatus: paymentStatus || "Pending"
      });
      await tenantDoc.save({ session });
      console.log(`Tenant created: ID ${tenantDoc._id}, User ${tenantUser._id}`);

      unit.tenant = tenantUser._id;
      unit.isOccupied = true;
      unit.unitType = unitType;
      await unit.save({ session });

      await session.commitTransaction();
      res.status(201).json({ message: "Tenant created" });
    } catch (err) {
      await session.abortTransaction();
      console.error("Create tenant error:", err.stack);
      res.status(500).json({ message: err.message || "Server error during tenant creation." });
    } finally {
      session.endSession();
    }
  }
);

// ADMIN or CARETAKER: Delete tenant (vacate unit)
router.delete(
  "/tenant/:tenantId",
  authenticate,
  requireRole("admin", "caretaker"),
  async (req, res) => {
    try {
      const { tenantId } = req.params;
      const tenant = await User.findById(tenantId);
      if (!tenant || tenant.role !== "tenant") return res.status(404).json({ message: "Tenant not found." });

      if (
        req.user.role === "caretaker" &&
        String(req.user.property) !== String(tenant.property)
      ) {
        return res.status(403).json({ message: "Not authorized to delete this tenant." });
      }

      const unit = await Unit.findById(tenant.unit);
      if (unit) {
        unit.tenant = null;
        unit.isOccupied = false;
        await unit.save();
      }

      tenant.isActive = false;
      await tenant.save();

      await Tenant.findOneAndDelete({ user: tenant._id });

      res.json({ message: "Tenant deleted and vacated successfully." });
    } catch (err) {
      console.error("Delete tenant error:", err);
      res.status(500).json({ message: "Server error during tenant deletion." });
    }
  }
);

export default router;