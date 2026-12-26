import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/monthly", async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);

    const incomeRes = await query(
      `SELECT
         COALESCE(SUM(amount), 0)::numeric(12,2) AS total_income,
         COALESCE(SUM(CASE WHEN payment_mode = 'Cash' THEN amount ELSE 0 END), 0)::numeric(12,2) AS cash_income,
         COALESCE(SUM(CASE WHEN payment_mode != 'Cash' THEN amount ELSE 0 END), 0)::numeric(12,2) AS online_income
       FROM payments
       WHERE TO_CHAR(payment_date, 'YYYY-MM') = $1`,
      [month]
    );

    const expenseRes = await query(
      `SELECT
         COALESCE(SUM(amount), 0)::numeric(12,2) AS total_expenditure,
         COALESCE(SUM(CASE WHEN payment_mode = 'Cash' THEN amount ELSE 0 END), 0)::numeric(12,2) AS cash_expenditure,
         COALESCE(SUM(CASE WHEN payment_mode != 'Cash' THEN amount ELSE 0 END), 0)::numeric(12,2) AS online_expenditure
       FROM expenses
       WHERE TO_CHAR(expense_date, 'YYYY-MM') = $1`,
      [month]
    );

    const expenditureList = await query(
      `SELECT e.*, ec.name AS category_name
       FROM expenses e
       LEFT JOIN expense_categories ec ON ec.id = e.category_id
       WHERE TO_CHAR(e.expense_date, 'YYYY-MM') = $1
       ORDER BY e.expense_date DESC, e.id DESC`,
      [month]
    );

    const categoryBreakdown = await query(
      `SELECT COALESCE(ec.name, 'Uncategorized') AS category_name,
              COALESCE(SUM(e.amount), 0)::numeric(12,2) AS total
       FROM expenses e
       LEFT JOIN expense_categories ec ON ec.id = e.category_id
       WHERE TO_CHAR(e.expense_date, 'YYYY-MM') = $1
       GROUP BY ec.name
       ORDER BY total DESC`,
      [month]
    );

    const incomeAmount = Number(incomeRes.rows[0].total_income || 0);
    const expenditureAmount = Number(expenseRes.rows[0].total_expenditure || 0);
    const savingAmount = incomeAmount - expenditureAmount;

    res.json({
      month,
      income_amount: incomeAmount,
      expenditure_amount: expenditureAmount,
      saving_amount: savingAmount,
      cash_income: Number(incomeRes.rows[0].cash_income || 0),
      online_income: Number(incomeRes.rows[0].online_income || 0),
      cash_expenditure: Number(expenseRes.rows[0].cash_expenditure || 0),
      online_expenditure: Number(expenseRes.rows[0].online_expenditure || 0),
      expenditure_report: expenditureList.rows,
      category_breakdown: categoryBreakdown.rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
