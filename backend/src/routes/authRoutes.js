import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Tenant from "../models/Tenant.js";
import Property from "../models/Property.js";
import Unit from "../models/Unit.js";
import Organization from "../models/Organization.js";
import { authenticate } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { normalizeRole, runAsSystem } from "../utils/tenantScope.js";

const router = express.Router();

async function findLegacyCredentialUser(email, password) {
  const legacyModels = [
    { model: Tenant, role: "TENANT" },
    { model: mongoose.models.Caretaker, role: "CARETAKER" }
  ];

  for (const { model, role } of legacyModels) {
    if (!model) continue;

    const record = await runAsSystem(async () =>
      model.findOne({ email }).select("+password")
    );
    if (!record || typeof record.password !== "string" || !/^\$2[aby]\$\d{2}\$/.test(record.password)) {
      continue;
    }
    if (!await bcrypt.compare(password, record.password)) return null;
    if (role === "TENANT" && record.tenancyStatus === "ENDED") return null;

    let user = record.user
      ? await runAsSystem(async () => User.findById(record.user))
      : null;
    if (user) {
      if (normalizeRole(user.role) !== role ||
        String(user.email || "").toLowerCase() !== email ||
        !user.isActive ||
        !await bcrypt.compare(password, user.password)) {
        return null;
      }
      return runAsSystem(async () =>
        User.findById(user._id).populate("property").populate("unit")
      );
    }

    if (!record.organizationId) return null;
    user = new User({
      name: record.name || email,
      email,
      phone: record.phone || "",
      password: record.password,
      role,
      organizationId: record.organizationId,
      property: record.property || record.propertyId || undefined,
      propertyIds: record.propertyIds || [],
      unit: record.unit || record.unitId || undefined,
      isActive: record.isActive !== false
    });
    await user.save();

    if (record.schema.path("user")) {
      record.user = user._id;
      await record.save();
    }
    return runAsSystem(async () =>
      User.findById(user._id).populate("property").populate("unit")
    );
  }

  return null;
}

// POST /api/auth/login - Authenticate user
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalizedEmail || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Invalid credentials." });
    }

    let user = await runAsSystem(async () =>
      User.findOne({ email: normalizedEmail }).populate("property").populate("unit")
    );
    if (!user) user = await findLegacyCredentialUser(normalizedEmail, password);
    if (!user || !user.isActive) {
      console.log(`Login failed: User not found or inactive for email ${normalizedEmail}`);
      return res.status(400).json({ message: "Invalid credentials." });
    }

    if (typeof user.password !== "string" || !user.password) {
      return res.status(400).json({ message: "Invalid credentials." });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log(`Login failed: Password mismatch for email ${normalizedEmail}`);
      return res.status(400).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      { id: user._id, role: normalizeRole(user.role), organizationId: user.organizationId },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );
    console.log(`Login successful: User ${user._id}, Role ${user.role}, Token ID ${user._id}`);

    res.json({
      token,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: normalizeRole(user.role),
        organizationId: user.organizationId,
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

router.post("/register-landlord", async (req, res) => {
  const { name, email, phone, password, organizationName, organizationType, city } = req.body;
  if (!name || !email || !password || !organizationName) {
    return res.status(400).json({ message: "Name, email, password, and organization name are required." });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters." });
  }

  try {
    await runAsSystem(async () => {
      const normalizedEmail = String(email).toLowerCase().trim();
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }

      const baseSlug = String(organizationName)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `landlord-${Date.now()}`;
      let slug = baseSlug;
      let suffix = 1;
      while (await Organization.findOne({ slug })) slug = `${baseSlug}-${suffix++}`;

      const organization = await Organization.create({
        name: organizationName,
        slug,
        type: ["AGENCY", "INDEPENDENT_LANDLORD"].includes(organizationType)
          ? organizationType
          : "INDEPENDENT_LANDLORD",
        status: "PENDING",
        plan: "FREE",
        settings: { primaryCity: String(city || "").trim() }
      });

      const owner = await User.create({
        name,
        email: normalizedEmail,
        phone: phone || "",
        password: await bcrypt.hash(String(password), 10),
        role: "ORG_OWNER",
        organizationId: organization._id,
        isActive: true
      });
      organization.owner = owner._id;
      await organization.save();

      const token = jwt.sign(
        { id: owner._id, role: "ORG_OWNER", organizationId: organization._id },
        process.env.JWT_SECRET,
        { expiresIn: "2d" }
      );
      res.status(201).json({
        message: "Landlord account created. Your portfolio is pending verification.",
        token,
        organization: { id: organization._id, name: organization.name, status: organization.status },
        user: { _id: owner._id, id: owner._id, name: owner.name, email: owner.email, phone: owner.phone, role: "ORG_OWNER", organizationId: organization._id }
      });
    });
  } catch (error) {
    console.error("Landlord registration error:", error);
    res.status(500).json({ message: "Could not register landlord." });
  }
});

// ADMIN: Register caretaker (only one per property)
router.post("/create-caretaker", authenticate, requireRole("admin"), async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    const propertyIds = [...new Set((req.body.propertyIds || [req.body.propertyId])
      .filter(Boolean)
      .map(String))];
    if (!propertyIds.length || !name || !email || !password) {
      return res.status(400).json({ message: "Name, email, password, and at least one property are required." });
    }

    const properties = await Property.find({ _id: { $in: propertyIds } });
    if (properties.length !== propertyIds.length) {
      return res.status(400).json({ message: "One or more properties were not found in your portfolio." });
    }
    if (properties.some(property => property.caretaker)) {
      return res.status(409).json({ message: "A selected property already has a caretaker." });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await runAsSystem(async () => await User.findOne({ email: normalizedEmail }));
    if (existing) return res.status(409).json({ message: "An account with this email already exists." });

    const caretaker = new User({
      name,
      email: normalizedEmail,
      phone,
      password: await bcrypt.hash(password, 10),
      role: "CARETAKER",
      organizationId: req.user.organizationId,
      property: propertyIds[0],
      propertyIds,
      assignedBy: req.user._id,
    });
    await caretaker.save();

    await Property.updateMany(
      { _id: { $in: propertyIds } },
      { $set: { caretaker: caretaker._id } }
    );

    res.status(201).json({
      message: "Caretaker created and assigned.",
      caretaker: { id: caretaker._id, name: caretaker.name, email: caretaker.email, propertyIds }
    });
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

      const allowedTypes = ["1B", "2B", "3B", "studio", "Bedsitter", "1-Bed", "2-Bed", "3-Bed"];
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

      if (["caretaker", "CARETAKER"].includes(req.user.role) &&
        !(req.user.propertyIds || [req.user.property]).filter(Boolean).map(String).includes(String(propertyId))) {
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
        role: "TENANT",
        organizationId: req.user.organizationId,
        property: propertyId,
        unit: unitId,
        assignedBy: req.user._id,
        isActive: true,
      });
      await tenantUser.save({ session });
      console.log(`User created: ID ${tenantUser._id}, Email ${email}`);

      const tenantDoc = new Tenant({
        user: tenantUser._id,
        organizationId: req.user.organizationId,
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
      unit.status = "OCCUPIED";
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
      if (!tenant || !["tenant", "TENANT"].includes(tenant.role)) return res.status(404).json({ message: "Tenant not found." });

      if (
        ["caretaker", "CARETAKER"].includes(req.user.role) &&
        !(req.user.propertyIds || [req.user.property]).filter(Boolean).map(String).includes(String(tenant.property))
      ) {
        return res.status(403).json({ message: "Not authorized to delete this tenant." });
      }

      const unit = await Unit.findById(tenant.unit);
      if (unit) {
        unit.tenant = null;
        unit.isOccupied = false;
        unit.status = "VACANT";
        await unit.save();
      }

      tenant.isActive = false;
      await tenant.save();

      await Tenant.findOneAndUpdate(
        { user: tenant._id },
        { tenancyStatus: "ENDED", leaseEndedAt: new Date() }
      );

      res.json({ message: "Tenant deleted and vacated successfully." });
    } catch (err) {
      console.error("Delete tenant error:", err);
      res.status(500).json({ message: "Server error during tenant deletion." });
    }
  }
);

export default router;