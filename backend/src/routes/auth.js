import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

router.post("/login", async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "Username and password are required" });
    }

    const result = await query(
      "SELECT id, username, password_hash, full_name FROM admin_users WHERE username = $1",
      [username.trim()]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    const admin = result.rows[0];
    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username, full_name: admin.full_name },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: { id: admin.id, username: admin.username, full_name: admin.full_name },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAdmin, async (req, res) => {
  res.json({ user: req.admin });
});

router.post("/change-password", requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "New password must be at least 6 characters" });
    }

    const result = await query(
      "SELECT id, password_hash FROM admin_users WHERE id = $1",
      [req.admin.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Admin user not found" });
    }

    const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!valid) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await query("UPDATE admin_users SET password_hash = $1 WHERE id = $2", [
      newHash,
      req.admin.id,
    ]);

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    next(err);
  }
});

export default router;
