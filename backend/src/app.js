import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import noticeRoutes from "./routes/noticeRoutes.js";
import problemRoutes from "./routes/problemRoutes.js";
import expenseRoutes from "./routes/expenseRoutes.js";
import unitRoutes from "./routes/unitRoutes.js";
import propertiesRoutes from "./routes/propertiesRoutes.js";
import tenantsRoutes from "./routes/tenantsRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import caretakerRoutes from "./routes/caretakerRoutes.js";
import maintenanceRequestRoutes from "./routes/MaintenanceRequestRoutes.js";
import mpesaCallbackRoutes from "./routes/mpesaRoutes.js";
import receiptRoutes from "./routes/receiptRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import exploreRoutes from "./routes/exploreRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file from ../.env
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();

// 🛡️ Secure CORS: Allow NyumbaIQ frontend origins
const allowedOrigins = [
  "http://localhost:3000",
  "https://nyumbaiq.com",
  "https://www.nyumbaiq.com",
  ...(process.env.CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean)
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));
app.use("/uploads", cors({ origin: allowedOrigins }), express.static(path.resolve("uploads"), {
  setHeaders: response => response.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
}));

// 🔐 Public + Auth Routes
app.use("/api/auth", authRoutes);

// 🧩 Application Feature Routes
app.use("/api/users", userRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/problems", problemRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/properties", propertiesRoutes);
app.use("/api/tenants", tenantsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/notices", noticeRoutes);
app.use("/api/caretaker", caretakerRoutes);
app.use("/api/maintenance", maintenanceRequestRoutes);
app.use("/api/mpesa", mpesaCallbackRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/explore", exploreRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/public", publicRoutes);

// ✅ Health Check
app.get("/", (req, res) => {
  res.send("API is running 🚀");
});

// 🔧 Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: "Server Error" });
});

// 🚀 Start Server
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/renttrack";

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

export default app;