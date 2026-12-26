import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

function computeNextDueDate(fromDateStr, feePeriod) {
  const raw = fromDateStr ? String(fromDateStr).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const [y, m, d] = raw.split("-").map(Number);
  const monthsToAdd =
    feePeriod === "Quarterly"
      ? 3
      : feePeriod === "Half-Yearly"
      ? 6
      : feePeriod === "Yearly"
      ? 12
      : 1;

  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);

  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

router.get("/", async (req, res, next) => {
  try {
    const { status, shift_id, search } = req.query;
    const conditions = [];
    const params = [];

    if (status && status !== "all") {
      params.push(status);
      conditions.push(`st.status = $${params.length}`);
    }
    if (shift_id && shift_id !== "all") {
      params.push(Number(shift_id));
      conditions.push(`st.shift_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(st.name ILIKE $${params.length} OR st.mobile ILIKE $${params.length} OR se.seat_number ILIKE $${params.length})`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await query(
      `SELECT st.*,
              se.seat_number,
              sh.name AS shift_name, sh.start_time, sh.end_time
       FROM students st
       LEFT JOIN seats se ON se.id = st.seat_id
       LEFT JOIN shifts sh ON sh.id = st.shift_id
       ${where}
       ORDER BY st.status ASC, se.sort_order ASC NULLS LAST, st.id DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const {
      seat_id,
      shift_id,
      name,
      mobile,
      address = "",
      guardian_name = "",
      guardian_mobile = "",
      id_proof = "",
      admission_date,
      fee_period = "Monthly",
      fee_amount = 0,
      next_due_date,
      notes = "",
    } = req.body;

    if (!name || !mobile) {
      return res.status(400).json({ message: "Student name and mobile number are required" });
    }

    const admDate = admission_date || new Date().toISOString().slice(0, 10);
    const dueDate = next_due_date || computeNextDueDate(admDate, fee_period);

    const result = await query(
      `INSERT INTO students (
        seat_id, shift_id, name, mobile, address, guardian_name, guardian_mobile,
        id_proof, admission_date, fee_period, fee_amount, next_due_date, status, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'active',$13)
      RETURNING *`,
      [
        seat_id || null,
        shift_id || null,
        name.trim(),
        mobile.trim(),
        address,
        guardian_name,
        guardian_mobile,
        id_proof,
        admDate,
        fee_period,
        Number(fee_amount || 0),
        dueDate,
        notes,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        message: "This seat is already occupied for the selected shift",
      });
    }
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const {
      seat_id,
      shift_id,
      name,
      mobile,
      address,
      guardian_name,
      guardian_mobile,
      id_proof,
      admission_date,
      fee_period,
      fee_amount,
      next_due_date,
      status,
      notes,
    } = req.body;

    const result = await query(
      `UPDATE students SET
        seat_id = $1,
        shift_id = $2,
        name = COALESCE($3, name),
        mobile = COALESCE($4, mobile),
        address = COALESCE($5, address),
        guardian_name = COALESCE($6, guardian_name),
        guardian_mobile = COALESCE($7, guardian_mobile),
        id_proof = COALESCE($8, id_proof),
        admission_date = COALESCE($9, admission_date),
        fee_period = COALESCE($10, fee_period),
        fee_amount = COALESCE($11, fee_amount),
        next_due_date = COALESCE($12, next_due_date),
        status = COALESCE($13, status),
        notes = COALESCE($14, notes),
        updated_at = NOW()
      WHERE id = $15
      RETURNING *`,
      [
        seat_id ?? null,
        shift_id ?? null,
        name,
        mobile,
        address,
        guardian_name,
        guardian_mobile,
        id_proof,
        admission_date,
        fee_period,
        fee_amount,
        next_due_date,
        status,
        notes,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Student not found" });
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        message: "This seat is already occupied for the selected shift",
      });
    }
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM students WHERE id = $1", [req.params.id]);
    res.json({ message: "Student deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
