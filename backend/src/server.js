import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db/pool.js";

import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import studentsRoutes from "./routes/students.js";
import seatsRoutes from "./routes/seats.js";
import shiftsRoutes from "./routes/shifts.js";
import paymentsRoutes from "./routes/payments.js";
import expensesRoutes from "./routes/expenses.js";
import reportsRoutes from "./routes/reports.js";
import enquiriesRoutes from "./routes/enquiries.js";
import settingsRoutes from "./routes/settings.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "The Paathshala Digital Library API" });
});

app.get("/api/health/db", async (req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    next(err);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/students", studentsRoutes);
app.use("/api/seats", seatsRoutes);
app.use("/api/shifts", shiftsRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/enquiries", enquiriesRoutes);
app.use("/api/settings", settingsRoutes);

app.use((err, req, res, _next) => {
  const status = err.status || 500;
  const isDbOrNetworkError =
    status >= 500 ||
    err.code === "ENOTFOUND" ||
    err.code === "ECONNREFUSED" ||
    err.code === "ETIMEDOUT" ||
    err.code === "28P01" ||
    /postgres|supabase|neon|pooler|connect/i.test(err.message || "");

  console.error(`[${req.method} ${req.originalUrl}]`, err.code || status, isDbOrNetworkError ? "Database/Server error" : err.message);

  res.status(isDbOrNetworkError && status < 500 ? 503 : status).json({
    message: isDbOrNetworkError
      ? "Service is temporarily unavailable. Please try again in a moment."
      : err.message || "Request failed",
  });
});

app.listen(PORT, () => {
  pool
    .query("ALTER TABLE payments ADD COLUMN IF NOT EXISTS fee_month VARCHAR(60) DEFAULT ''")
    .catch(() => {});
  console.log(`Server running on http://localhost:${PORT}`);
});
