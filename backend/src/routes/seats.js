import { Router } from "express";
import { pool, query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/", async (req, res, next) => {
  try {
    const seatsRes = await query(
      "SELECT * FROM seats ORDER BY sort_order ASC, id ASC"
    );
    const activeStudentsRes = await query(
      `SELECT st.id, st.name, st.mobile, st.seat_id, st.shift_id, st.next_due_date, st.fee_amount,
              sh.name AS shift_name, sh.start_time, sh.end_time
       FROM students st
       LEFT JOIN shifts sh ON sh.id = st.shift_id
       WHERE st.status = 'active' AND st.seat_id IS NOT NULL`
    );

    const bySeat = new Map();
    for (const s of activeStudentsRes.rows) {
      if (!bySeat.has(s.seat_id)) bySeat.set(s.seat_id, []);
      bySeat.get(s.seat_id).push(s);
    }

    const seats = seatsRes.rows.map((seat) => ({
      ...seat,
      occupants: bySeat.get(seat.id) || [],
    }));

    res.json(seats);
  } catch (err) {
    next(err);
  }
});

router.post("/sync-count", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { total_seats, seat_prefix = "" } = req.body;
    const count = Number(total_seats);
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      return res.status(400).json({ message: "Total seats must be between 1 and 500" });
    }

    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT id, seat_number, sort_order FROM seats ORDER BY sort_order ASC, id ASC"
    );
    const currentCount = existing.rowCount;

    if (count < currentCount) {
      const seatsToRemove = existing.rows.slice(count);
      const removeIds = seatsToRemove.map((s) => s.id);

      const occupiedRes = await client.query(
        `SELECT se.seat_number, st.name
         FROM students st
         JOIN seats se ON se.id = st.seat_id
         WHERE st.status = 'active' AND st.seat_id = ANY($1::int[])
         ORDER BY se.sort_order ASC`,
        [removeIds]
      );

      if (occupiedRes.rowCount > 0) {
        await client.query("ROLLBACK");
        const details = occupiedRes.rows
          .map((r) => `Seat ${r.seat_number} (${r.name})`)
          .join(", ");
        return res.status(409).json({
          message: `Cannot reduce seats to ${count} because ${details} is currently occupied. Reassign or deactivate the student first.`,
        });
      }

      await client.query("DELETE FROM seats WHERE id = ANY($1::int[])", [removeIds]);
    } else if (count > currentCount) {
      const maxOrder =
        currentCount > 0 ? existing.rows[currentCount - 1].sort_order : 0;
      for (let i = currentCount + 1; i <= count; i++) {
        const label = `${seat_prefix}${i}`;
        const order = Math.max(i, maxOrder + (i - currentCount));
        await client.query(
          `INSERT INTO seats (seat_number, sort_order) VALUES ($1, $2) ON CONFLICT (seat_number) DO NOTHING`,
          [label, order]
        );
      }
    }

    await client.query(
      "UPDATE library_settings SET total_seats = $1, seat_prefix = $2, updated_at = NOW() WHERE id = 1",
      [count, seat_prefix]
    );

    await client.query("COMMIT");
    res.json({ message: `Seats synced to ${count}`, total_seats: count });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const { seat_number, status, notes } = req.body;
    const result = await query(
      `UPDATE seats SET
        seat_number = COALESCE($1, seat_number),
        status = COALESCE($2, status),
        notes = COALESCE($3, notes)
      WHERE id = $4 RETURNING *`,
      [seat_number, status, notes, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Seat not found" });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
