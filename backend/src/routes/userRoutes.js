import express from "express";
const router = express.Router();

// List all users/tenants (admin/landlord)
router.get("/", (req, res) => {
  // return user list
  res.json([]);
});
// Add new user/tenant
router.post("/", (req, res) => {
  res.json({});
});
// Get user/tenant by ID
router.get("/:id", (req, res) => {
  res.json({});
});
// Update user/tenant
router.put("/:id", (req, res) => {
  res.json({});
});
// Delete user/tenant
router.delete("/:id", (req, res) => {
  res.json({});
});
// Get own profile
router.get("/me", (req, res) => {
  res.json({ id: "me", role: "user" });
});

export default router;