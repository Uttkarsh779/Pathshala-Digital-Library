import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import pg from "pg";
import dotenv from "dotenv";
import { pool } from "./pool.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function ensureDatabaseExists() {
  const dbUrl = new URL(process.env.DATABASE_URL);
  const targetDb = dbUrl.pathname.replace(/^\//, "");
  if (
    !targetDb ||
    targetDb === "postgres" ||
    (dbUrl.hostname !== "localhost" && dbUrl.hostname !== "127.0.0.1")
  ) {
    return;
  }

  dbUrl.pathname = "/postgres";
  const client = new pg.Client({
    connectionString: dbUrl.toString(),
    ssl:
      process.env.DATABASE_SSL === "true"
        ? { rejectUnauthorized: false }
        : false,
  });

  await client.connect();
  try {
    const res = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [targetDb]
    );
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${targetDb.replace(/"/g, '""')}"`);
      console.log(`Created database "${targetDb}".`);
    }
  } finally {
    await client.end();
  }
}

async function initDatabase() {
  await ensureDatabaseExists();
  const schemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(schemaSql);

  // Seed / update Admin users
  const admins = [
    ["sudhanshukumarray982@gmail.com", "Sudhanshu@1", "Sudhanshu Kr. Ray"],
    ["uttkarsh.builds@gmail.com", "Uttkarsh@01", "Uttkarsh Tiwari"],
  ];
  for (const [username, plainPassword, fullName] of admins) {
    const hash = await bcrypt.hash(plainPassword, 10);
    await pool.query(
      `INSERT INTO admin_users (username, password_hash, full_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (username) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           full_name = EXCLUDED.full_name`,
      [username, hash, fullName]
    );
  }

  // Seed library settings
  await pool.query(
    `INSERT INTO library_settings (id, library_name, director_name, director_mobile, manager_name, manager_mobile, address)
     VALUES (1, 'The Paathshala Digital Library', 'Sudhanshu Kr. Ray', '9123446755', 'Chandrabhushan Dubey', '7909048221', 'Keorhi, Kudra Parsathua Road 821108, Kaimur')
     ON CONFLICT (id) DO UPDATE SET
       address = CASE WHEN library_settings.address = '' THEN EXCLUDED.address ELSE library_settings.address END`
  );

  // Seed default shifts
  const defaultShifts = [
    ["Morning", "06:00", "12:00", 500],
    ["Afternoon", "12:00", "18:00", 500],
    ["Evening", "18:00", "22:00", 400],
    ["Full Day", "06:00", "22:00", 900],
  ];
  for (const [name, start, end, fee] of defaultShifts) {
    await pool.query(
      `INSERT INTO shifts (name, start_time, end_time, default_fee)
       VALUES ($1, $2, $3, $4) ON CONFLICT (name) DO NOTHING`,
      [name, start, end, fee]
    );
  }

  // Seed default 50 seats
  const seatCount = await pool.query("SELECT COUNT(*)::int AS cnt FROM seats");
  if (seatCount.rows[0].cnt === 0) {
    for (let i = 1; i <= 50; i++) {
      await pool.query(
        `INSERT INTO seats (seat_number, sort_order) VALUES ($1, $2) ON CONFLICT (seat_number) DO NOTHING`,
        [String(i), i]
      );
    }
  }

  // Seed default expense categories
  const categories = [
    "Rent",
    "Electricity / AC",
    "Wi-Fi / Internet",
    "Drinking Water",
    "Cleaning & Maintenance",
    "Staff Salary",
    "Furniture & Repairs",
    "Miscellaneous",
  ];
  for (const cat of categories) {
    await pool.query(
      `INSERT INTO expense_categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
      [cat]
    );
  }

  console.log("Database initialized successfully.");
  await pool.end();
}

initDatabase().catch((err) => {
  console.error("Database initialization failed:", err);
  process.exit(1);
});
