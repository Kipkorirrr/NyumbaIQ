import User from "../models/User.js";
import Tenant from "../models/Tenant.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

// LOGIN CONTROLLER (your code, unchanged)
export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });

  res.json({
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  });
};

// CREATE TENANT CONTROLLER (use this for registering a tenant)
export const createTenant = async (req, res) => {
  try {
    const { name, email, phone, idNumber, password, propertyId, unitId, unitType } = req.body;

    // 1. Check for existing user or tenant with this email
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: "User already exists" });

    const existingTenant = await Tenant.findOne({ email });
    if (existingTenant) return res.status(400).json({ message: "Tenant already exists" });

    // 2. Create User
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      phone,
      idNumber,
      password: hashedPassword,
      role: "tenant",
    });

    // 3. Create Tenant (link to user if desired)
    const tenant = await Tenant.create({
      name,
      email,
      phone,
      idNumber,
      propertyId,
      unitId,
      unitType,
      userId: user._id, // add this field in TenantSchema if you want to link
    });

    res.status(201).json({ user, tenant });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};