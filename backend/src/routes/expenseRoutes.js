import express from "express";
const router = express.Router();

router.get("/", (req, res) => { res.json([]); });
router.post("/", (req, res) => { res.json({}); });
router.get("/:id", (req, res) => { res.json({}); });
router.put("/:id", (req, res) => { res.json({}); });
router.delete("/:id", (req, res) => { res.json({}); });

export default router;