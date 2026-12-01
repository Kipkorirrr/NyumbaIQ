import fs from "fs";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, "../..");

export const storageProvider = String(process.env.STORAGE_PROVIDER || "local").toLowerCase();

export function getUploadDirectory(category) {
  if (!["properties", "maintenance"].includes(category)) {
    throw new Error("Unsupported upload category");
  }
  return path.join(backendRoot, "uploads", category);
}

export function ensureUploadDirectory(category) {
  const directory = getUploadDirectory(category);
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

export function createUploadMiddleware(category, fieldName, maxCount = 5) {
  if (storageProvider !== "local") {
    throw new Error(`Storage provider "${storageProvider}" is not configured`);
  }

  const directory = ensureUploadDirectory(category);
  const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, directory),
    filename: (_req, file, cb) => {
      const extension = path.extname(file.originalname).toLowerCase();
      const base = path.basename(file.originalname, extension)
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80) || "upload";
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${extension}`);
    }
  });

  const upload = multer({
    storage: diskStorage,
    limits: { fileSize: 10 * 1024 * 1024, files: maxCount },
    fileFilter: (_req, file, cb) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
        return;
      }
      cb(null, true);
    }
  });

  return maxCount === 1 ? upload.single(fieldName) : upload.array(fieldName, maxCount);
}

export function createPropertyUploadMiddleware() {
  if (storageProvider !== "local") {
    throw new Error(`Storage provider "${storageProvider}" is not configured`);
  }

  const directory = ensureUploadDirectory("properties");
  const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, directory),
    filename: (_req, file, cb) => {
      const extension = path.extname(file.originalname).toLowerCase();
      const base = path.basename(file.originalname, extension)
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80) || "property";
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${extension}`);
    }
  });

  const upload = multer({
    storage: diskStorage,
    limits: { fileSize: 10 * 1024 * 1024, files: 11 },
    fileFilter: (_req, file, cb) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
        return;
      }
      cb(null, true);
    }
  });

  return upload.fields([
    { name: "coverImage", maxCount: 1 },
    { name: "gallery", maxCount: 10 }
  ]);
}

export function getPublicFileUrl(category, filename) {
  return `/uploads/${category}/${encodeURIComponent(filename)}`;
}
