import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/", async (req, res, next) => {
  try {
    const result = await query("SELECT * FROM library_settings WHERE id = 1");
    res.json(result.rows[0] || {});
  } catch (err) {
    next(err);
  }
});

router.put("/", async (req, res, next) => {
  try {
    const {
      library_name,
      director_name,
      director_mobile,
      manager_name,
      manager_mobile,
      address,
      total_seats,
      seat_prefix,
      admission_fee,
      receipt_prefix,
      whatsapp_reminder_template,
      whatsapp_receipt_template,
    } = req.body;

    const result = await query(
      `UPDATE library_settings SET
        library_name = COALESCE($1, library_name),
        director_name = COALESCE($2, director_name),
        director_mobile = COALESCE($3, director_mobile),
        manager_name = COALESCE($4, manager_name),
        manager_mobile = COALESCE($5, manager_mobile),
        address = COALESCE($6, address),
        total_seats = COALESCE($7, total_seats),
        seat_prefix = COALESCE($8, seat_prefix),
        admission_fee = COALESCE($9, admission_fee),
        receipt_prefix = COALESCE($10, receipt_prefix),
        whatsapp_reminder_template = COALESCE($11, whatsapp_reminder_template),
        whatsapp_receipt_template = COALESCE($12, whatsapp_receipt_template),
        updated_at = NOW()
      WHERE id = 1
      RETURNING *`,
      [
        library_name,
        director_name,
        director_mobile,
        manager_name,
        manager_mobile,
        address,
        total_seats,
        seat_prefix,
        admission_fee,
        receipt_prefix,
        whatsapp_reminder_template,
        whatsapp_receipt_template,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
