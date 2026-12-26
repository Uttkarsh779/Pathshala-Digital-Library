import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/summary", async (req, res, next) => {
  try {
    const currentMonth = new Date().toISOString().slice(0, 7);

    const [
      activeStudentsRes,
      totalSeatsRes,
      occupiedSeatsRes,
      todayIncomeRes,
      monthIncomeRes,
      monthExpenseRes,
      overdueCountRes,
      dueStudentsRes,
      waitingEnquiriesRes,
      incomeTrendRes,
      expenseTrendRes,
      shiftBreakdownRes,
      paymentModeRes,
    ] = await Promise.all([
      query("SELECT COUNT(*)::int AS cnt FROM students WHERE status = 'active'"),
      query("SELECT COUNT(*)::int AS cnt FROM seats WHERE status = 'available'"),
      query(
        "SELECT COUNT(DISTINCT seat_id)::int AS cnt FROM students WHERE status = 'active' AND seat_id IS NOT NULL"
      ),
      query(
        "SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS total FROM payments WHERE payment_date = CURRENT_DATE"
      ),
      query(
        "SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS total FROM payments WHERE TO_CHAR(payment_date, 'YYYY-MM') = $1",
        [currentMonth]
      ),
      query(
        "SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS total FROM expenses WHERE TO_CHAR(expense_date, 'YYYY-MM') = $1",
        [currentMonth]
      ),
      query(
        "SELECT COUNT(*)::int AS cnt FROM students WHERE status = 'active' AND next_due_date < CURRENT_DATE"
      ),
      query(
        `SELECT st.id, st.name, st.mobile, st.fee_amount, st.fee_period, st.next_due_date,
                se.seat_number, sh.name AS shift_name
         FROM students st
         LEFT JOIN seats se ON se.id = st.seat_id
         LEFT JOIN shifts sh ON sh.id = st.shift_id
         WHERE st.status = 'active' AND st.next_due_date <= (CURRENT_DATE + INTERVAL '5 days')
         ORDER BY st.next_due_date ASC
         LIMIT 20`
      ),
      query("SELECT COUNT(*)::int AS cnt FROM enquiries WHERE status = 'waiting'"),
      query(
        `SELECT TO_CHAR(payment_date, 'YYYY-MM') AS month,
                COALESCE(SUM(amount), 0)::numeric(12,2) AS total
         FROM payments
         WHERE payment_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'
         GROUP BY TO_CHAR(payment_date, 'YYYY-MM')`
      ),
      query(
        `SELECT TO_CHAR(expense_date, 'YYYY-MM') AS month,
                COALESCE(SUM(amount), 0)::numeric(12,2) AS total
         FROM expenses
         WHERE expense_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'
         GROUP BY TO_CHAR(expense_date, 'YYYY-MM')`
      ),
      query(
        `SELECT sh.id, sh.name AS shift_name, sh.start_time, sh.end_time,
                COUNT(st.id)::int AS student_count
         FROM shifts sh
         LEFT JOIN students st ON st.shift_id = sh.id AND st.status = 'active'
         GROUP BY sh.id, sh.name, sh.start_time, sh.end_time
         ORDER BY sh.start_time ASC`
      ),
      query(
        `SELECT payment_mode, COALESCE(SUM(amount), 0)::numeric(12,2) AS total
         FROM payments
         WHERE TO_CHAR(payment_date, 'YYYY-MM') = $1
         GROUP BY payment_mode`,
        [currentMonth]
      ),
    ]);

    const incomeMap = new Map(
      incomeTrendRes.rows.map((r) => [r.month, Number(r.total || 0)])
    );
    const expenseMap = new Map(
      expenseTrendRes.rows.map((r) => [r.month, Number(r.total || 0)])
    );

    const monthly_trend = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      const inc = incomeMap.get(key) || 0;
      const exp = expenseMap.get(key) || 0;
      monthly_trend.push({
        month: key,
        label,
        income: inc,
        expenditure: exp,
        saving: inc - exp,
      });
    }

    const totalSeats = totalSeatsRes.rows[0].cnt;
    const occupiedSeats = occupiedSeatsRes.rows[0].cnt;
    const income = Number(monthIncomeRes.rows[0].total || 0);
    const expenditure = Number(monthExpenseRes.rows[0].total || 0);

    res.json({
      month: currentMonth,
      active_students: activeStudentsRes.rows[0].cnt,
      total_seats: totalSeats,
      occupied_seats: occupiedSeats,
      occupancy_rate: totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0,
      today_income: Number(todayIncomeRes.rows[0].total || 0),
      monthly_income: income,
      monthly_expenditure: expenditure,
      monthly_saving: income - expenditure,
      overdue_count: overdueCountRes.rows[0].cnt,
      waiting_enquiries: waitingEnquiriesRes.rows[0].cnt,
      due_students: dueStudentsRes.rows,
      monthly_trend,
      shift_occupancy: shiftBreakdownRes.rows,
      payment_mode_split: paymentModeRes.rows.map((r) => ({
        payment_mode: r.payment_mode,
        total: Number(r.total || 0),
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
