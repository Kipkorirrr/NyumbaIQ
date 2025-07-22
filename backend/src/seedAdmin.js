import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/User.js";

// Set __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from parent directory
dotenv.config({ path: path.join(__dirname, "..", ".env") });

async function seedAdmin() {
  await mongoose.connect(process.env.MONGODB_URI);

  const existing = await User.findOne({ role: "admin" });
  if (existing) {
    console.log("Admin already exists");
    process.exit();
  }

  const password = process.env.ADMIN_PASSWORD || "admin123";
  const admin = new User({
    name: "Landlord",
    email: process.env.ADMIN_EMAIL || "admin@example.com",
    password: await bcrypt.hash(password, 10),
    role: "admin"
  });
  await admin.save();
  console.log("Admin created with email:", admin.email, "and password:", password);
  process.exit();
}

seedAdmin();