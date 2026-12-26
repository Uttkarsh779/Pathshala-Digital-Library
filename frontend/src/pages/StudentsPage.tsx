import { useEffect, useState, type FormEvent } from "react";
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
  Table,
  type TableColumn,
} from "../components/ui";
import type { Seat, Shift, Student } from "../types";
import { formatCurrency, formatDate } from "../utils/whatsapp";

const FEE_PERIOD_OPTIONS = [
  { label: "Monthly", value: "Monthly" },
  { label: "Quarterly", value: "Quarterly" },
  { label: "Half-Yearly", value: "Half-Yearly" },
  { label: "Yearly", value: "Yearly" },
];

const emptyForm = {
  seat_id: "",
  shift_id: "",
  name: "",
  mobile: "",
  address: "",
  guardian_name: "",
  guardian_mobile: "",
  id_proof: "",
  admission_date: new Date().toISOString().slice(0, 10),
  fee_period: "Monthly",
  fee_amount: "",
  next_due_date: "",
  status: "active" as "active" | "inactive",
  notes: "",
};

const StudentsPage = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [shiftFilter, setShiftFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [seatSearch, setSeatSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (shiftFilter !== "all") qs.set("shift_id", shiftFilter);
      if (search.trim()) qs.set("search", search.trim());

      const [studentsRes, seatsRes, shiftsRes] = await Promise.all([
        api.get<Student[]>(`/students?${qs.toString()}`),
        api.get<Seat[]>("/seats"),
        api.get<Shift[]>("/shifts"),
      ]);
      setStudents(studentsRes);
      setSeats(seatsRes);
      setShifts(shiftsRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter, shiftFilter]);

  const openAdd = () => {
    setEditing(null);
    setSeatSearch("");
    const defaultShift = shifts[0];
    setForm({
      ...emptyForm,
      shift_id: defaultShift ? String(defaultShift.id) : "",
      fee_amount: defaultShift ? String(defaultShift.default_fee) : "",
    });
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setSeatSearch(s.seat_number || "");
    setForm({
      seat_id: s.seat_id ? String(s.seat_id) : "",
      shift_id: s.shift_id ? String(s.shift_id) : "",
      name: s.name,
      mobile: s.mobile,
      address: s.address || "",
      guardian_name: s.guardian_name || "",
      guardian_mobile: s.guardian_mobile || "",
      id_proof: s.id_proof || "",
      admission_date: s.admission_date ? s.admission_date.slice(0, 10) : "",
      fee_period: s.fee_period || "Monthly",
      fee_amount: String(s.fee_amount ?? ""),
      next_due_date: s.next_due_date ? s.next_due_date.slice(0, 10) : "",
      status: s.status,
      notes: s.notes || "",
    });
    setModalOpen(true);
  };

  const handleShiftChange = (shiftId: string) => {
    const sh = shifts.find((x) => String(x.id) === shiftId);
    setForm((prev) => ({
      ...prev,
      shift_id: shiftId,
      fee_amount: !editing && sh ? String(sh.default_fee) : prev.fee_amount,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        seat_id: form.seat_id ? Number(form.seat_id) : null,
        shift_id: form.shift_id ? Number(form.shift_id) : null,
        fee_amount: Number(form.fee_amount || 0),
        next_due_date: form.next_due_date || undefined,
      };
      if (editing) {
        await api.put(`/students/${editing.id}`, payload);
        toast.success("Student updated");
      } else {
        await api.post("/students", payload);
        toast.success("Student registered");
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save student");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/students/${deleteTarget.id}`);
      toast.success("Student deleted");
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  const columns: TableColumn<Student>[] = [
    {
      key: "seat_number",
      label: "Seat No",
      sortValue: (r) => r.seat_number || "",
      render: (r) => <strong>{r.seat_number || "-"}</strong>,
    },
    { key: "name", label: "Name", sortValue: (r) => r.name },
    {
      key: "shift_name",
      label: "Shift",
      render: (r) => r.shift_name || "-",
    },
    {
      key: "admission_date",
      label: "Admission Date",
      render: (r) => formatDate(r.admission_date),
    },
    { key: "fee_period", label: "Fee Period" },
    {
      key: "fee_amount",
      label: "Amount",
      sortValue: (r) => Number(r.fee_amount),
      render: (r) => formatCurrency(r.fee_amount),
    },
    {
      key: "next_due_date",
      label: "Next Due",
      render: (r) => formatDate(r.next_due_date),
    },
    { key: "mobile", label: "Mobile Number" },
    {
      key: "address",
      label: "Address",
      render: (r) => r.address || "-",
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <Badge tone={r.status === "active" ? "success" : "neutral"} dot>
          {r.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          <Button size="sm" variant="ghost" onClick={() => openEdit(r)}>
            Edit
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
        title="Students"
        subtitle="Manage student seat allocations, admission dates, fee periods, and contact details"
        actions={
          <Button icon={<Icon name="plus" size={16} />} onClick={openAdd}>
            Add Student
          </Button>
        }
      />

      <Card>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem",
            alignItems: "end",
          }}
        >
          <Input
            label="Search"
            placeholder="Name, mobile, or seat no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadAll()}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: "Active", value: "active" },
              { label: "Inactive / Left", value: "inactive" },
              { label: "All", value: "all" },
            ]}
          />
          <Select
            label="Shift"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            options={[
              { label: "All Shifts", value: "all" },
              ...shifts.map((s) => ({ label: s.name, value: String(s.id) })),
            ]}
          />
          <Button variant="outline" onClick={loadAll}>
            Search
          </Button>
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={columns}
            data={students}
            keyField="id"
            emptyMessage="No students found"
            stackBelow={900}
          />
        )}
      </Card>

      {modalOpen && (
        <Modal
          title={editing ? "Edit Student" : "New Student Registration"}
          onClose={() => setModalOpen(false)}
          size="lg"
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
            <FormSection title="Seat & Timing">
              <FormGrid>
                <Input
                  label="Type Seat No"
                  placeholder="e.g. 12"
                  value={seatSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSeatSearch(val);
                    const q = val.trim().toLowerCase();
                    if (q) {
                      const exact = seats.find(
                        (s) =>
                          (s.status === "available" || String(s.id) === form.seat_id) &&
                          s.seat_number.toLowerCase() === q
                      );
                      if (exact) {
                        setForm((prev) => ({ ...prev, seat_id: String(exact.id) }));
                      }
                    }
                  }}
                />
                <Select
                  label="Seat No"
                  value={form.seat_id}
                  onChange={(e) => setForm({ ...form, seat_id: e.target.value })}
                  placeholder="Select Seat"
                  options={seats
                    .filter((s) => {
                      const eligible =
                        s.status === "available" || String(s.id) === form.seat_id;
                      if (!eligible) return false;
                      const q = seatSearch.trim().toLowerCase();
                      return !q || s.seat_number.toLowerCase().includes(q);
                    })
                    .map((s) => ({
                      label: `Seat ${s.seat_number}`,
                      value: String(s.id),
                    }))}
                />
                <Select
                  label="Shift / Timing"
                  value={form.shift_id}
                  onChange={(e) => handleShiftChange(e.target.value)}
                  placeholder="Select Shift"
                  options={shifts.map((s) => ({
                    label: `${s.name} (${s.start_time} - ${s.end_time})`,
                    value: String(s.id),
                  }))}
                />
              </FormGrid>
            </FormSection>

            <FormSection title="Student Details">
              <FormGrid>
                <Input
                  label="Full Name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <Input
                  label="Mobile Number"
                  required
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                />
                <Input
                  label="Guardian Name"
                  value={form.guardian_name}
                  onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                />
                <Input
                  label="Guardian Mobile"
                  value={form.guardian_mobile}
                  onChange={(e) => setForm({ ...form, guardian_mobile: e.target.value })}
                />
                <Input
                  label="ID Proof (Aadhaar / ID No)"
                  value={form.id_proof}
                  onChange={(e) => setForm({ ...form, id_proof: e.target.value })}
                />
                <Input
                  label="Address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </FormGrid>
            </FormSection>

            <FormSection title="Fee & Admission">
              <FormGrid>
                <Input
                  label="Admission Date"
                  type="date"
                  required
                  value={form.admission_date}
                  onChange={(e) => setForm({ ...form, admission_date: e.target.value })}
                />
                <Select
                  label="Fee Period"
                  value={form.fee_period}
                  onChange={(e) => setForm({ ...form, fee_period: e.target.value })}
                  options={FEE_PERIOD_OPTIONS}
                />
                <Input
                  label="Amount (₹)"
                  type="number"
                  required
                  value={form.fee_amount}
                  onChange={(e) => setForm({ ...form, fee_amount: e.target.value })}
                />
                <Input
                  label="Next Due Date"
                  type="date"
                  value={form.next_due_date}
                  onChange={(e) => setForm({ ...form, next_due_date: e.target.value })}
                  hint="Leave blank to auto-calculate from Admission Date"
                />
                {editing && (
                  <Select
                    label="Status"
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as "active" | "inactive" })
                    }
                    options={[
                      { label: "Active", value: "active" },
                      { label: "Inactive / Left", value: "inactive" },
                    ]}
                  />
                )}
              </FormGrid>
            </FormSection>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saving}>
                {editing ? "Save Changes" : "Register Student"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Student"
          message={`Are you sure you want to delete ${deleteTarget.name}? All their payment records will also be removed.`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

export default StudentsPage;
