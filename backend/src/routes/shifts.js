import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/", async (req, res, next) => {
  try {
    const result = await query("SELECT * FROM shifts ORDER BY start_time ASC, id ASC");
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, start_time, end_time, default_fee } = req.body;
    if (!name || !start_time || !end_time) {
      return res.status(400).json({ message: "Name, start time, and end time are required" });
    }
    const result = await query(
      `INSERT INTO shifts (name, start_time, end_time, default_fee)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name.trim(), start_time, end_time, Number(default_fee || 0)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ message: "A shift with this name already exists" });
    }
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const { name, start_time, end_time, default_fee, is_active } = req.body;
    const result = await query(
      `UPDATE shifts SET
        name = COALESCE($1, name),
        start_time = COALESCE($2, start_time),
        end_time = COALESCE($3, end_time),
        default_fee = COALESCE($4, default_fee),
        is_active = COALESCE($5, is_active)
      WHERE id = $6 RETURNING *`,
      [name, start_time, end_time, default_fee, is_active, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Shift not found" });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM shifts WHERE id = $1", [req.params.id]);
    res.json({ message: "Shift deleted" });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(400).json({ message: "Cannot delete shift assigned to students" });
    }
    next(err);
  }
});

export default router;
