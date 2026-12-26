import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { api } from "../api/client";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  FormGrid,
  FormSection,
  Icon,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  StatCard,
  Table,
  type TableColumn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import logoImg from "../assets/logo.jpg";
import type { Payment, Student } from "../types";
import { buildWhatsAppUrl, fillTemplate, formatCurrency, formatDate } from "../utils/whatsapp";
import styles from "./PaymentsPage.module.css";

const formatMonthName = (val?: string | null): string => {
  if (!val) return "-";
  const ym = val.slice(0, 7);
  const [year, month] = ym.split("-");
  if (!year || !month) return val;
  const d = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

const PaymentsPage = () => {
  const { settings } = useAuth();
  const [searchParams] = useSearchParams();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [modeFilter, setModeFilter] = useState("all");
  const [dueSearch, setDueSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<Payment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    student_id: "",
    payment_type: "seat_fee" as "admission" | "seat_fee" | "other",
    fee_period: "Monthly",
    fee_month: new Date().toISOString().slice(0, 7),
    amount: "",
    payment_mode: "Cash" as "Cash" | "UPI" | "Online",
    transaction_ref: "",
    payment_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set("month", monthFilter);
      if (modeFilter !== "all") qs.set("payment_mode", modeFilter);
      const [payRes, stuRes] = await Promise.all([
        api.get<Payment[]>(`/payments?${qs.toString()}`),
        api.get<Student[]>("/students?status=active"),
      ]);
      setPayments(payRes);
      setStudents(stuRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load payments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [monthFilter, modeFilter]);

  const openCollectForStudent = (st: Student, type: "seat_fee" | "admission" = "seat_fee") => {
    setEditingPayment(null);
    setStudentSearch("");
    setForm({
      student_id: String(st.id),
      payment_type: type,
      fee_period: st.fee_period || "Monthly",
      fee_month: new Date().toISOString().slice(0, 7),
      amount:
        type === "admission"
          ? String(settings?.admission_fee ?? st.fee_amount ?? "")
          : String(st.fee_amount ?? ""),
      payment_mode: "Cash",
      transaction_ref: "",
      payment_date: new Date().toISOString().slice(0, 10),
      notes: "",
    });
    setModalOpen(true);
  };

  const openEditPayment = (p: Payment) => {
    setEditingPayment(p);
    setForm({
      student_id: String(p.student_id),
      payment_type: p.payment_type,
      fee_period: p.fee_period || "Monthly",
      fee_month: (p.fee_month || p.period_start || p.payment_date || "").slice(0, 7),
      amount: String(p.amount ?? ""),
      payment_mode: p.payment_mode,
      transaction_ref: p.transaction_ref || "",
      payment_date: p.payment_date ? p.payment_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: p.notes || "",
    });
    setModalOpen(true);
  };

  useEffect(() => {
    const prefillId = searchParams.get("studentId");
    if (prefillId && students.length > 0) {
      const st = students.find((s) => String(s.id) === prefillId);
      if (st) openCollectForStudent(st);
    }
  }, [searchParams, students]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const summary = useMemo(() => {
    let todayTotal = 0;
    let monthTotal = 0;
    let cashTotal = 0;
    let onlineTotal = 0;
    for (const p of payments) {
      const amt = Number(p.amount || 0);
      monthTotal += amt;
      if (p.payment_date?.slice(0, 10) === todayStr) todayTotal += amt;
      if (p.payment_mode === "Cash") cashTotal += amt;
      else onlineTotal += amt;
    }
    return { todayTotal, monthTotal, cashTotal, onlineTotal };
  }, [payments, todayStr]);

  const dueQueue = useMemo(() => {
    const q = dueSearch.trim().toLowerCase();
    return [...students]
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.mobile.toLowerCase().includes(q) ||
          (s.seat_number || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.next_due_date || "").localeCompare(b.next_due_date || ""));
  }, [students, dueSearch]);

  const overdueCount = useMemo(
    () => students.filter((s) => (s.next_due_date || "").slice(0, 10) <= todayStr).length,
    [students, todayStr]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => String(s.id) === form.student_id) || null,
    [students, form.student_id]
  );

  const filteredModalStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.mobile.toLowerCase().includes(q) ||
        (s.seat_number || "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const handleStudentSelect = (studentId: string) => {
    const st = students.find((s) => String(s.id) === studentId);
    setForm((prev) => ({
      ...prev,
      student_id: studentId,
      fee_period: st?.fee_period || prev.fee_period,
      amount:
        prev.payment_type === "admission"
          ? String(settings?.admission_fee ?? st?.fee_amount ?? "")
          : st
          ? String(st.fee_amount)
          : prev.amount,
    }));
  };

  const handlePaymentTypeChange = (type: "admission" | "seat_fee" | "other") => {
    setForm((prev) => ({
      ...prev,
      payment_type: type,
      amount:
        type === "admission"
          ? String(settings?.admission_fee ?? prev.amount)
          : type === "seat_fee" && selectedStudent
          ? String(selectedStudent.fee_amount)
          : prev.amount,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPayment) {
        await api.put(`/payments/${editingPayment.id}`, {
          payment_type: form.payment_type,
          fee_period: form.fee_period,
          fee_month: form.fee_month,
          amount: Number(form.amount),
          payment_mode: form.payment_mode,
          transaction_ref: form.transaction_ref,
          payment_date: form.payment_date,
          notes: form.notes,
        });
        toast.success(`Payment #${editingPayment.receipt_no} updated`);
        setModalOpen(false);
        setEditingPayment(null);
        await loadData();
      } else {
        const created = await api.post<Payment>("/payments", {
          ...form,
          student_id: Number(form.student_id),
          amount: Number(form.amount),
        });
        toast.success(`Payment saved • Receipt #${created.receipt_no}`);
        setModalOpen(false);
        await loadData();
        // Open receipt immediately for printing / WhatsApp
        setReceiptTarget({
          ...created,
          student_name: selectedStudent?.name,
          student_mobile: selectedStudent?.mobile,
          seat_number: selectedStudent?.seat_number,
          shift_name: selectedStudent?.shift_name,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save payment");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/payments/${deleteTarget.id}`);
      toast.success("Payment deleted");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  const sendWhatsAppReminder = (s: Student) => {
    const template =
      settings?.whatsapp_reminder_template ||
      "Hello {name}, your library fee of Rs.{amount} for Seat {seatNo} ({shift}) is due on {dueDate}.";
    const msg = fillTemplate(template, {
      name: s.name,
      libraryName: settings?.library_name || "The Paathshala Digital Library",
      amount: s.fee_amount,
      seatNo: s.seat_number || "-",
      shift: s.shift_name || "-",
      dueDate: formatDate(s.next_due_date),
    });
    window.open(buildWhatsAppUrl(s.mobile, msg), "_blank", "noopener,noreferrer");
  };

  const handlePrintReceipt = (r: Payment) => {
    const win = window.open("", "_blank", "width=800,height=700");
    if (!win) {
      toast.error("Please allow pop-ups to print the receipt.");
      return;
    }
    const libName = settings?.library_name || "The Paathshala Digital Library";
    const libAddress = settings?.address || "Keorhi, Kudra Parsathua Road 821108, Kaimur";
    const dirName = settings?.director_name || "Sudhanshu Kr. Ray";
    const dirMobile = settings?.director_mobile || "9123446755";
    const mgrName = settings?.manager_name || "Chandrabhushan Dubey";
    const mgrMobile = settings?.manager_mobile || "7909048221";
    const feeMonthLabel = formatMonthName(r.fee_month || r.period_start || r.payment_date);
    const feeTypeLabel =
      r.payment_type === "admission"
        ? "Admission Fee"
        : r.payment_type === "seat_fee"
        ? "Seat / Library Fee"
        : "Other";
    const logoUrl = new URL("/logo.jpg", window.location.origin).href;

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Fee Receipt - ${r.receipt_no}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 24px;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #17181c;
      background: #fff;
    }
    .box {
      max-width: 680px;
      margin: 0 auto;
      border: 1px solid #cbd5e1;
      padding: 20px 24px;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 12px;
      border-bottom: 1.5px solid #1e293b;
    }
    .logo {
      width: 52px;
      height: 52px;
      object-fit: contain;
    }
    .title { font-size: 18px; font-weight: 700; color: #0f172a; }
    .addr { font-size: 12.5px; color: #475569; margin-top: 2px; }
    .contacts { font-size: 11.5px; color: #475569; margin-top: 3px; }
    .subbar {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 14px;
    }
    .body { padding: 0; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px 24px;
      margin-bottom: 16px;
    }
    .label { font-size: 11px; color: #64748b; display: block; }
    .val { font-size: 13.5px; font-weight: 600; color: #0f172a; }
    .amountBox {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      margin-bottom: 22px;
    }
    .amountLabel { font-weight: 700; color: #0f172a; font-size: 14px; }
    .amountVal { font-size: 18px; font-weight: 700; color: #0f172a; }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 22px;
      border-top: 1px dashed #d1d5db;
      font-size: 12px;
      color: #6b6f76;
    }
    .sig {
      border-top: 1px solid #6b6f76;
      padding-top: 4px;
      min-width: 150px;
      text-align: center;
      font-weight: 600;
      color: #17181c;
    }
  </style>
</head>
<body>
  <div class="box">
    <div class="header">
      <img src="${logoUrl}" alt="${libName}" class="logo" />
      <div>
        <div class="title">${libName}</div>
        <div class="addr">${libAddress}</div>
        <div class="contacts">Director: ${dirName} (${dirMobile}) • Manager: ${mgrName} (${mgrMobile})</div>
      </div>
    </div>
    <div class="subbar">
      <span>OFFICIAL FEE RECEIPT</span>
      <span>Receipt No: ${r.receipt_no}</span>
    </div>
    <div class="body">
      <div class="grid">
        <div><span class="label">Student Name</span><span class="val">${r.student_name || "-"}</span></div>
        <div><span class="label">Payment Date</span><span class="val">${formatDate(r.payment_date)}</span></div>
        <div><span class="label">Seat No</span><span class="val">${r.seat_number || "-"}</span></div>
        <div><span class="label">Shift / Timing</span><span class="val">${r.shift_name || "-"}</span></div>
        <div><span class="label">Fee Type & Month</span><span class="val">${feeTypeLabel} — ${feeMonthLabel}</span></div>
        <div><span class="label">Billing Cycle</span><span class="val">${formatDate(r.period_start)} – ${formatDate(r.period_end)} (${r.fee_period})</span></div>
        <div><span class="label">Payment Mode</span><span class="val">${r.payment_mode}${r.transaction_ref ? ` (${r.transaction_ref})` : ""}</span></div>
      </div>
      <div class="amountBox">
        <span class="amountLabel">Total Amount Paid</span>
        <span class="amountVal">${formatCurrency(r.amount)}</span>
      </div>
      <div class="footer">
        <span>Thank you for studying with us!</span>
        <span class="sig">Authorized Signatory</span>
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`);
    win.document.close();
  };

  const sendWhatsAppReceipt = (p: Payment) => {
    if (!p.student_mobile) return;
    const template =
      settings?.whatsapp_receipt_template ||
      "Hello {name}, thank you for your payment of Rs.{amount} ({paymentMode}) for Seat {seatNo} at {libraryName}. Receipt No: {receiptNo}.";
    const msg = fillTemplate(template, {
      name: p.student_name || "Student",
      amount: p.amount,
      paymentMode: p.payment_mode,
      seatNo: p.seat_number || "-",
      libraryName: settings?.library_name || "The Paathshala Digital Library",
      receiptNo: p.receipt_no,
      dueDate: formatDate(p.period_end),
    });
    window.open(buildWhatsAppUrl(p.student_mobile, msg), "_blank", "noopener,noreferrer");
  };

  const dueColumns: TableColumn<Student>[] = [
    {
      key: "seat_number",
      label: "Seat",
      render: (r) => <strong>{r.seat_number || "-"}</strong>,
    },
    { key: "name", label: "Student" },
    { key: "shift_name", label: "Shift", render: (r) => r.shift_name || "-" },
    { key: "mobile", label: "Mobile" },
    { key: "fee_amount", label: "Fee", render: (r) => formatCurrency(r.fee_amount) },
    {
      key: "next_due_date",
      label: "Due Date",
      render: (r) => {
        const d = (r.next_due_date || "").slice(0, 10);
        const tone = d < todayStr ? "danger" : d === todayStr ? "warning" : "success";
        return (
          <Badge tone={tone} dot>
            {formatDate(r.next_due_date)}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          <Button size="sm" onClick={() => openCollectForStudent(r, "seat_fee")}>
            Collect {formatCurrency(r.fee_amount)}
          </Button>
          <Button size="sm" variant="outline" onClick={() => sendWhatsAppReminder(r)}>
            WhatsApp
          </Button>
        </div>
      ),
    },
  ];

  const paymentColumns: TableColumn<Payment>[] = [
    { key: "receipt_no", label: "Receipt No" },
    { key: "payment_date", label: "Date", render: (r) => formatDate(r.payment_date) },
    { key: "seat_number", label: "Seat", render: (r) => r.seat_number || "-" },
    { key: "student_name", label: "Student" },
    {
      key: "payment_type",
      label: "Type",
      render: (r) =>
        r.payment_type === "admission"
          ? "Admission Fee"
          : r.payment_type === "seat_fee"
          ? "Seat Fee"
          : "Other",
    },
    {
      key: "fee_month",
      label: "Fee Month",
      render: (r) => (
        <Badge tone="primary">
          {formatMonthName(r.fee_month || r.period_start || r.payment_date)}
        </Badge>
      ),
    },
    { key: "fee_period", label: "Period" },
    { key: "amount", label: "Amount", render: (r) => formatCurrency(r.amount) },
    {
      key: "payment_mode",
      label: "Mode",
      render: (r) => (
        <Badge tone={r.payment_mode === "Cash" ? "info" : "success"}>
          {r.payment_mode}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          <Button size="sm" variant="outline" onClick={() => setReceiptTarget(r)}>
            Receipt
          </Button>
          <Button size="sm" variant="ghost" onClick={() => sendWhatsAppReceipt(r)}>
            WhatsApp
          </Button>
          <Button size="sm" variant="danger" onClick={() => setDeleteTarget(r)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <PageHeader
        title="Fee Collection"
        subtitle="Quickly collect student fees, send WhatsApp reminders, and print receipts"
        actions={
          <Button
            icon={<Icon name="plus" size={16} />}
            onClick={() => {
              setEditingPayment(null);
              setStudentSearch("");
              setModalOpen(true);
            }}
          >
            Collect Fee
          </Button>
        }
      />

      <div
        className="erp-two-up-sm"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "1rem",
        }}
      >
        <StatCard
          label="Today's Collection"
          value={formatCurrency(summary.todayTotal)}
          icon={<Icon name="wallet" size={22} />}
        />
        <StatCard
          label="Month Collection"
          value={formatCurrency(summary.monthTotal)}
          icon={<Icon name="star" size={22} />}
        />
        <StatCard
          label="Cash / Online Split"
          value={`${formatCurrency(summary.cashTotal)} / ${formatCurrency(summary.onlineTotal)}`}
          icon={<Icon name="badge" size={22} />}
        />
        <StatCard
          label="Due / Overdue Students"
          value={overdueCount}
          icon={<Icon name="alert" size={22} />}
        />
      </div>

      <Card
        title="Quick Collect — Active Students (Sorted by Due Date)"
        subtitle="Search by seat no, name, or mobile and collect fee in 1 click"
        action={
          <div style={{ width: "100%", maxWidth: "260px" }}>
            <Input
              placeholder="Search seat, name, mobile..."
              value={dueSearch}
              onChange={(e) => setDueSearch(e.target.value)}
            />
          </div>
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={dueColumns}
            data={dueQueue}
            keyField="id"
            emptyMessage="No active students found"
            defaultPageSize={5}
            stackBelow={900}
          />
        )}
      </Card>

      <Card title="Payment History & Receipts">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem",
          }}
        >
          <Input
            label="Month"
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          />
          <Select
            label="Payment Mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={[
              { label: "All Modes", value: "all" },
              { label: "Cash", value: "Cash" },
              { label: "UPI", value: "UPI" },
              { label: "Online", value: "Online" },
            ]}
          />
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={paymentColumns}
            data={payments}
            keyField="id"
            emptyMessage="No payments recorded for this filter"
            stackBelow={900}
          />
        )}
      </Card>

      {modalOpen && (
        <Modal
          title={editingPayment ? `Edit Payment #${editingPayment.receipt_no}` : "Collect Fee Payment"}
          onClose={() => {
            setModalOpen(false);
            setEditingPayment(null);
          }}
          size="md"
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
            <FormSection title="Payment Details">
              <FormGrid>
                {!editingPayment && (
                  <Input
                    label="Search Student"
                    placeholder="Type name, mobile, or seat no..."
                    value={studentSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudentSearch(val);
                      const q = val.trim().toLowerCase();
                      if (q) {
                        const matches = students.filter(
                          (s) =>
                            s.name.toLowerCase().includes(q) ||
                            s.mobile.toLowerCase().includes(q) ||
                            (s.seat_number || "").toLowerCase().includes(q)
                        );
                        if (matches.length === 1) {
                          handleStudentSelect(String(matches[0].id));
                        }
                      }
                    }}
                  />
                )}
                <Select
                  label={
                    editingPayment
                      ? "Student"
                      : `Student (${filteredModalStudents.length} ${filteredModalStudents.length === 1 ? "match" : "matches"})`
                  }
                  required
                  disabled={!!editingPayment}
                  value={form.student_id}
                  onChange={(e) => handleStudentSelect(e.target.value)}
                  placeholder="Select Student"
                  options={filteredModalStudents.map((s) => ({
                    label: `${s.seat_number ? `Seat ${s.seat_number} - ` : ""}${s.name} (${s.mobile})`,
                    value: String(s.id),
                  }))}
                />
                <Select
                  label="Payment Type"
                  value={form.payment_type}
                  onChange={(e) =>
                    handlePaymentTypeChange(
                      e.target.value as "admission" | "seat_fee" | "other"
                    )
                  }
                  options={[
                    { label: "Seat / Library Fee", value: "seat_fee" },
                    { label: "Admission Fee", value: "admission" },
                    { label: "Other", value: "other" },
                  ]}
                />
                <Input
                  label="Fee For Month"
                  type="month"
                  required
                  value={form.fee_month}
                  onChange={(e) => setForm({ ...form, fee_month: e.target.value })}
                />
                <Select
                  label="Fee Period"
                  value={form.fee_period}
                  onChange={(e) => setForm({ ...form, fee_period: e.target.value })}
                  options={[
                    { label: "Monthly", value: "Monthly" },
                    { label: "Quarterly", value: "Quarterly" },
                    { label: "Half-Yearly", value: "Half-Yearly" },
                    { label: "Yearly", value: "Yearly" },
                  ]}
                />
                <Input
                  label="Amount (₹)"
                  type="number"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
                <Select
                  label="Payment Mode"
                  value={form.payment_mode}
                  onChange={(e) =>
                    setForm({ ...form, payment_mode: e.target.value as "Cash" | "UPI" | "Online" })
                  }
                  options={[
                    { label: "Cash", value: "Cash" },
                    { label: "UPI", value: "UPI" },
                    { label: "Online / Bank Transfer", value: "Online" },
                  ]}
                />
                <Input
                  label="Payment Date"
                  type="date"
                  required
                  value={form.payment_date}
                  onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                />
                <Input
                  label="Transaction Ref / UTR (Optional)"
                  value={form.transaction_ref}
                  onChange={(e) => setForm({ ...form, transaction_ref: e.target.value })}
                />
                <Input
                  label="Notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </FormGrid>
            </FormSection>

            {selectedStudent && (
              <div style={{ fontSize: "0.85rem", color: "var(--erp-text-muted)" }}>
                Seat: <strong>{selectedStudent.seat_number || "-"}</strong> • Shift:{" "}
                <strong>{selectedStudent.shift_name || "-"}</strong> • Current Due:{" "}
                <strong>{formatDate(selectedStudent.next_due_date)}</strong>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saving}>
                Save & Generate Receipt
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {receiptTarget && (
        <Modal
          title={`Fee Receipt #${receiptTarget.receipt_no}`}
          onClose={() => setReceiptTarget(null)}
          size="md"
        >
          <div>
            <div id="printable-receipt" className={styles.receiptBox}>
              <div className={styles.receiptHeader}>
                <img
                  src={logoImg}
                  alt="The Paathshala Digital Library"
                  className={styles.receiptLogo}
                />
                <div>
                  <div className={styles.receiptTitle}>
                    {settings?.library_name || "The Paathshala Digital Library"}
                  </div>
                  <div className={styles.receiptAddress}>
                    {settings?.address || "Keorhi, Kudra Parsathua Road 821108, Kaimur"}
                  </div>
                  <div className={styles.receiptContacts}>
                    Director: {settings?.director_name || "Sudhanshu Kr. Ray"} ({settings?.director_mobile || "9123446755"}) • Manager: {settings?.manager_name || "Chandrabhushan Dubey"} ({settings?.manager_mobile || "7909048221"})
                  </div>
                </div>
              </div>

              <div className={styles.receiptSubBar}>
                <span>OFFICIAL FEE RECEIPT</span>
                <span>Receipt No: {receiptTarget.receipt_no}</span>
              </div>

              <div className={styles.receiptBody}>
                <div className={styles.receiptGrid}>
                  <div>
                    <span className={styles.receiptFieldLabel}>Student Name</span>
                    <span className={styles.receiptFieldVal}>
                      {receiptTarget.student_name || "-"}
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Payment Date</span>
                    <span className={styles.receiptFieldVal}>
                      {formatDate(receiptTarget.payment_date)}
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Seat No</span>
                    <span className={styles.receiptFieldVal}>
                      {receiptTarget.seat_number || "-"}
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Shift / Timing</span>
                    <span className={styles.receiptFieldVal}>
                      {receiptTarget.shift_name || "-"}
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Fee Type & Month</span>
                    <span className={styles.receiptFieldVal}>
                      {receiptTarget.payment_type === "admission"
                        ? "Admission Fee"
                        : receiptTarget.payment_type === "seat_fee"
                        ? "Seat / Library Fee"
                        : "Other"}{" "}
                      — {formatMonthName(receiptTarget.fee_month || receiptTarget.period_start || receiptTarget.payment_date)}
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Billing Cycle</span>
                    <span className={styles.receiptFieldVal}>
                      {formatDate(receiptTarget.period_start)} – {formatDate(receiptTarget.period_end)} ({receiptTarget.fee_period})
                    </span>
                  </div>
                  <div>
                    <span className={styles.receiptFieldLabel}>Payment Mode</span>
                    <span className={styles.receiptFieldVal}>
                      {receiptTarget.payment_mode}
                      {receiptTarget.transaction_ref ? ` (${receiptTarget.transaction_ref})` : ""}
                    </span>
                  </div>
                </div>

                <div className={styles.receiptAmountBox}>
                  <span className={styles.receiptAmountLabel}>Total Amount Paid</span>
                  <span className={styles.receiptAmountVal}>
                    {formatCurrency(receiptTarget.amount)}
                  </span>
                </div>

                <div className={styles.receiptFooter}>
                  <span>Thank you for studying with us!</span>
                  <span className={styles.signatureLine}>Authorized Signatory</span>
                </div>
              </div>
            </div>

            <div className={styles.receiptActions}>
              <Button variant="outline" onClick={() => sendWhatsAppReceipt(receiptTarget)}>
                Send on WhatsApp
              </Button>
              <Button icon={<Icon name="printer" size={16} />} onClick={() => handlePrintReceipt(receiptTarget)}>
                Print Receipt
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Payment"
          message={`Delete receipt ${deleteTarget.receipt_no} (${formatCurrency(deleteTarget.amount)})?`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

export default PaymentsPage;
