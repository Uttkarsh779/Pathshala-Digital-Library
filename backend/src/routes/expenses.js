import { Router } from "express";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/categories", async (req, res, next) => {
  try {
    const result = await query("SELECT * FROM expense_categories ORDER BY name ASC");
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

router.post("/categories", async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: "Category name is required" });
    const result = await query(
      "INSERT INTO expense_categories (name) VALUES ($1) RETURNING *",
      [name.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ message: "Category already exists" });
    }
    next(err);
  }
});

router.delete("/categories/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM expense_categories WHERE id = $1", [req.params.id]);
    res.json({ message: "Category deleted" });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { month, category_id } = req.query;
    const conditions = [];
    const params = [];

    if (month) {
      params.push(month);
      conditions.push(`TO_CHAR(e.expense_date, 'YYYY-MM') = $${params.length}`);
    }
    if (category_id && category_id !== "all") {
      params.push(Number(category_id));
      conditions.push(`e.category_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await query(
      `SELECT e.*, ec.name AS category_name
       FROM expenses e
       LEFT JOIN expense_categories ec ON ec.id = e.category_id
       ${where}
       ORDER BY e.expense_date DESC, e.id DESC`,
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
      category_id,
      title,
      amount,
      payment_mode = "Cash",
      expense_date,
      notes = "",
    } = req.body;

    if (!title || amount === undefined || Number(amount) < 0) {
      return res.status(400).json({ message: "Title and valid amount are required" });
    }

    const result = await query(
      `INSERT INTO expenses (category_id, title, amount, payment_mode, expense_date, notes)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [
        category_id || null,
        title.trim(),
        Number(amount),
        payment_mode,
        expense_date || new Date().toISOString().slice(0, 10),
        notes,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const { category_id, title, amount, payment_mode, expense_date, notes } = req.body;
    const result = await query(
      `UPDATE expenses SET
        category_id = $1,
        title = COALESCE($2, title),
        amount = COALESCE($3, amount),
        payment_mode = COALESCE($4, payment_mode),
        expense_date = COALESCE($5, expense_date),
        notes = COALESCE($6, notes)
      WHERE id = $7 RETURNING *`,
      [
        category_id ?? null,
        title,
        amount !== undefined ? Number(amount) : null,
        payment_mode,
        expense_date,
        notes,
        req.params.id,
      ]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Expense not found" });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM expenses WHERE id = $1", [req.params.id]);
    res.json({ message: "Expense deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
