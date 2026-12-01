import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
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
import notificationRoutes from "./routes/notificationRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file from ../.env
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();

function stripUnsafeKeys(value) {
  if (Array.isArray(value)) return value.map(stripUnsafeKeys);
  if (!value || typeof value !== "object") {
    return value;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  return Object.entries(value).reduce((result, [key, nestedValue]) => {
    if (
      key.startsWith("$") ||
      key.includes(".") ||
      ["__proto__", "prototype", "constructor"].includes(key)
    ) return result;
    result[key] = stripUnsafeKeys(nestedValue);
    return result;
  }, {});
}

function isSafeKey(key) {
  return !(
    String(key).startsWith("$") ||
    String(key).includes(".") ||
    ["__proto__", "prototype", "constructor"].includes(String(key))
  );
}

function sanitizeRequestData(req, res, next) {
  let body = stripUnsafeKeys(req.body);
  Object.defineProperty(req, "body", {
    configurable: true,
    enumerable: true,
    get: () => body,
    set: value => {
      const cleanValue = stripUnsafeKeys(value);
      body = new Proxy(cleanValue && typeof cleanValue === "object" ? cleanValue : {}, {
        set(target, key, nestedValue) {
          if (!isSafeKey(key)) return true;
          target[key] = stripUnsafeKeys(nestedValue);
          return true;
        },
        defineProperty(target, key, descriptor) {
          if (!isSafeKey(key)) return true;
          if ("value" in descriptor) descriptor.value = stripUnsafeKeys(descriptor.value);
          return Reflect.defineProperty(target, key, descriptor);
        }
      });
    }
  });
  req.body = body;
  Object.defineProperty(req, "query", {
    configurable: true,
    enumerable: true,
    writable: true,
    value: stripUnsafeKeys(req.query)
  });
  req.params = stripUnsafeKeys(req.params);
  next();
}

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

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json({ limit: "10mb" }));
app.use(morgan("dev"));
app.use(sanitizeRequestData);
app.use("/uploads", cors({ origin: allowedOrigins }), express.static(path.resolve("uploads"), {
  setHeaders: response => response.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
}));

// 🔐 Public + Auth Routes
app.use("/api/auth/login", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
}));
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
app.use("/api/notifications", notificationRoutes);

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
  .connect(MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000
  })
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

export default app;