import { Router } from "express";
import { pool, query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

function addPeriod(dateStr, feePeriod) {
  const raw = dateStr ? String(dateStr).slice(0, 10) : new Date().toISOString().slice(0, 10);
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
    const { month, payment_mode, student_id } = req.query;
    const conditions = [];
    const params = [];

    if (month) {
      params.push(month);
      conditions.push(`TO_CHAR(p.payment_date, 'YYYY-MM') = $${params.length}`);
    }
    if (payment_mode && payment_mode !== "all") {
      params.push(payment_mode);
      conditions.push(`p.payment_mode = $${params.length}`);
    }
    if (student_id) {
      params.push(Number(student_id));
      conditions.push(`p.student_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await query(
      `SELECT p.*,
              st.name AS student_name, st.mobile AS student_mobile,
              se.seat_number,
              sh.name AS shift_name
       FROM payments p
       JOIN students st ON st.id = p.student_id
       LEFT JOIN seats se ON se.id = st.seat_id
       LEFT JOIN shifts sh ON sh.id = st.shift_id
       ${where}
       ORDER BY p.payment_date DESC, p.id DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      student_id,
      payment_type = "seat_fee",
      fee_period = "Monthly",
      fee_month = "",
      period_start,
      period_end,
      amount,
      payment_mode = "Cash",
      transaction_ref = "",
      payment_date,
      notes = "",
      advance_due_date = true,
    } = req.body;

    if (!student_id || amount === undefined || Number(amount) < 0) {
      return res.status(400).json({ message: "Student and valid amount are required" });
    }

    await client.query("BEGIN");

    const settingsRes = await client.query("SELECT receipt_prefix FROM library_settings WHERE id = 1");
    const prefix = settingsRes.rows[0]?.receipt_prefix || "PDL";
    const receiptNo = `${prefix}-${Date.now().toString().slice(-6)}`;
    const payDate = payment_date || new Date().toISOString().slice(0, 10);

    // Preserve the student's joining-date billing cycle (e.g., 14th of every month)
    const studentRes = await client.query(
      "SELECT admission_date, next_due_date FROM students WHERE id = $1",
      [Number(student_id)]
    );
    const stu = studentRes.rows[0];
    const cycleStart =
      period_start ||
      (stu?.next_due_date ? new Date(stu.next_due_date).toISOString().slice(0, 10) : null) ||
      (stu?.admission_date ? new Date(stu.admission_date).toISOString().slice(0, 10) : null) ||
      payDate;
    const cycleEnd = period_end || addPeriod(cycleStart, fee_period);

    const inserted = await client.query(
      `INSERT INTO payments (
        receipt_no, student_id, payment_type, fee_period, fee_month, period_start, period_end,
        amount, payment_mode, transaction_ref, payment_date, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        receiptNo,
        Number(student_id),
        payment_type,
        fee_period,
        fee_month,
        cycleStart,
        cycleEnd,
        Number(amount),
        payment_mode,
        transaction_ref,
        payDate,
        notes,
      ]
    );

    if (advance_due_date && payment_type === "seat_fee") {
      await client.query(
        `UPDATE students SET next_due_date = $1, updated_at = NOW() WHERE id = $2`,
        [cycleEnd, Number(student_id)]
      );
    }

    await client.query("COMMIT");
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const {
      payment_type,
      fee_period,
      fee_month,
      amount,
      payment_mode,
      transaction_ref,
      payment_date,
      notes,
    } = req.body;

    const result = await query(
      `UPDATE payments SET
        payment_type = COALESCE($1, payment_type),
        fee_period = COALESCE($2, fee_period),
        fee_month = COALESCE($3, fee_month),
        amount = COALESCE($4, amount),
        payment_mode = COALESCE($5, payment_mode),
        transaction_ref = COALESCE($6, transaction_ref),
        payment_date = COALESCE($7, payment_date),
        notes = COALESCE($8, notes)
      WHERE id = $9 RETURNING *`,
      [
        payment_type,
        fee_period,
        fee_month,
        amount !== undefined ? Number(amount) : null,
        payment_mode,
        transaction_ref,
        payment_date,
        notes,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Payment not found" });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM payments WHERE id = $1", [req.params.id]);
    res.json({ message: "Payment deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
