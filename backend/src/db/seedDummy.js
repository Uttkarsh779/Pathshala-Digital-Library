import { pool } from "./pool.js";

async function seedDummyData() {
  const existingStudents = await pool.query("SELECT COUNT(*)::int AS cnt FROM students");
  if (existingStudents.rows[0].cnt > 0) {
    console.log("Dummy data skipped: students table already has records.");
    await pool.end();
    return;
  }

  const shiftsRes = await pool.query("SELECT id, name, default_fee FROM shifts ORDER BY id ASC");
  const seatsRes = await pool.query("SELECT id, seat_number FROM seats ORDER BY sort_order ASC, id ASC");
  const catsRes = await pool.query("SELECT id, name FROM expense_categories");

  const shiftByName = new Map(shiftsRes.rows.map((s) => [s.name, s]));
  const seatByNum = new Map(seatsRes.rows.map((s) => [s.seat_number, s.id]));
  const catByName = new Map(catsRes.rows.map((c) => [c.name, c.id]));

  const today = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const daysOffset = (offset) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return iso(d);
  };
  const monthsOffset = (mOffset, day = 5) => {
    const d = new Date(today.getFullYear(), today.getMonth() + mOffset, day);
    return iso(d);
  };

  const sampleStudents = [
    ["1", "Morning", "Aarav Kumar", "9876543210", "Kudra, Kaimur", "2026-09-05", "Monthly", 500, daysOffset(-4)],
    ["1", "Afternoon", "Priya Kumari", "9876543211", "Keorhi, Kaimur", "2026-10-10", "Monthly", 500, daysOffset(2)],
    ["2", "Full Day", "Rohit Sharma", "9876543212", "Parsathua, Kaimur", "2026-09-12", "Monthly", 900, daysOffset(-2)],
    ["3", "Morning", "Neha Singh", "9876543213", "Bhabua Road, Kaimur", "2026-11-01", "Monthly", 500, daysOffset(12)],
    ["4", "Evening", "Vikash Tiwari", "9876543214", "Kudra Bazar", "2026-10-15", "Monthly", 400, daysOffset(0)],
    ["5", "Full Day", "Ankit Verma", "9876543215", "Mohania, Kaimur", "2026-08-20", "Quarterly", 2500, daysOffset(20)],
    ["6", "Morning", "Pooja Patel", "9876543216", "Keorhi, Kaimur", "2026-11-10", "Monthly", 500, daysOffset(-1)],
    ["7", "Afternoon", "Saurabh Mishra", "9876543217", "Sasaram Road", "2026-10-05", "Monthly", 500, daysOffset(15)],
    ["8", "Full Day", "Kajal Kumari", "9876543218", "Kudra Station Road", "2026-09-25", "Monthly", 900, daysOffset(3)],
    ["9", "Evening", "Deepak Yadav", "9876543219", "Parsathua, Kaimur", "2026-11-18", "Monthly", 400, daysOffset(18)],
    ["10", "Full Day", "Manish Gupta", "9876543220", "Bhabua, Kaimur", "2026-10-01", "Yearly", 9500, daysOffset(120)],
    ["12", "Morning", "Ritu Raj", "9876543221", "Kudra, Kaimur", "2026-12-01", "Monthly", 500, daysOffset(4)],
  ];

  const insertedStudents = [];
  for (const [seatNum, shiftName, name, mobile, address, admDate, period, fee, dueDate] of sampleStudents) {
    const seatId = seatByNum.get(seatNum) || null;
    const shift = shiftByName.get(shiftName) || shiftsRes.rows[0];
    const res = await pool.query(
      `INSERT INTO students (
        seat_id, shift_id, name, mobile, address, admission_date, fee_period, fee_amount, next_due_date, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active') RETURNING *`,
      [seatId, shift.id, name, mobile, address, admDate, period, fee, dueDate]
    );
    insertedStudents.push(res.rows[0]);
  }

  // Seed historical + current month payments
  const modes = ["Cash", "UPI", "Online"];
  let receiptSeq = 1001;
  for (let m = -3; m <= 0; m++) {
    for (let i = 0; i < insertedStudents.length; i++) {
      const st = insertedStudents[i];
      const payDate = m === 0 && i < 3 ? iso(today) : monthsOffset(m, 3 + (i % 20));
      const mode = modes[(i + Math.abs(m)) % modes.length];
      await pool.query(
        `INSERT INTO payments (
          receipt_no, student_id, payment_type, fee_period, period_start, period_end, amount, payment_mode, payment_date
        ) VALUES ($1,$2,'seat_fee',$3,$4,$5,$6,$7,$8)`,
        [
          `PDL-${receiptSeq++}`,
          st.id,
          st.fee_period,
          payDate,
          st.next_due_date,
          m === 0 && i === 10 ? 900 : st.fee_amount,
          mode,
          payDate,
        ]
      );
    }
  }

  // Seed expenses across the last 4 months
  const monthlyExpenses = [
    ["Rent", "Library Hall Monthly Rent", 12000, "Online", 2],
    ["Electricity / AC", "Electricity & AC Bill", 3800, "UPI", 7],
    ["Wi-Fi / Internet", "Broadband Fiber Plan", 999, "UPI", 10],
    ["Drinking Water", "RO Water Cans", 650, "Cash", 14],
    ["Cleaning & Maintenance", "Daily Cleaning Staff", 1500, "Cash", 18],
    ["Staff Salary", "Desk Caretaker Allowance", 4500, "Cash", 25],
  ];

  for (let m = -3; m <= 0; m++) {
    for (const [catName, title, amt, mode, day] of monthlyExpenses) {
      const catId = catByName.get(catName) || null;
      await pool.query(
        `INSERT INTO expenses (category_id, title, amount, payment_mode, expense_date)
         VALUES ($1,$2,$3,$4,$5)`,
        [catId, title, amt, mode, monthsOffset(m, day)]
      );
    }
  }

  // Seed sample enquiries
  const morningId = shiftByName.get("Morning")?.id || null;
  const fullDayId = shiftByName.get("Full Day")?.id || null;
  await pool.query(
    `INSERT INTO enquiries (name, mobile, preferred_shift_id, status, notes) VALUES
     ('Shubham Kumar', '9811122233', $1, 'waiting', 'Wants corner seat near window'),
     ('Nandini Kumari', '9811122244', $2, 'waiting', 'Will join from 1st of next month'),
     ('Prashant Dubey', '9811122255', $1, 'converted', 'Joined Morning shift')`,
    [morningId, fullDayId]
  );

  console.log("Dummy data seeded successfully.");
  await pool.end();
}

seedDummyData().catch((err) => {
  console.error("Seeding dummy data failed:", err);
  process.exit(1);
});
