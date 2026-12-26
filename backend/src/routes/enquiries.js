import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/", async (req, res, next) => {
  try {
    const result = await query(
      `SELECT e.*, sh.name AS preferred_shift_name
       FROM enquiries e
       LEFT JOIN shifts sh ON sh.id = e.preferred_shift_id
       ORDER BY e.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, mobile, preferred_shift_id, notes = "" } = req.body;
    if (!name || !mobile) {
      return res.status(400).json({ message: "Name and mobile number are required" });
    }
    const result = await query(
      `INSERT INTO enquiries (name, mobile, preferred_shift_id, notes)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [name.trim(), mobile.trim(), preferred_shift_id || null, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const { name, mobile, preferred_shift_id, status, notes } = req.body;
    const result = await query(
      `UPDATE enquiries SET
        name = COALESCE($1, name),
        mobile = COALESCE($2, mobile),
        preferred_shift_id = COALESCE($3, preferred_shift_id),
        status = COALESCE($4, status),
        notes = COALESCE($5, notes)
       WHERE id = $6 RETURNING *`,
      [name, mobile, preferred_shift_id ?? null, status, notes, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Enquiry not found" });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM enquiries WHERE id = $1", [req.params.id]);
    res.json({ message: "Enquiry deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
