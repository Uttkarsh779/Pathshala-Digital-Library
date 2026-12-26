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
import type { Expense, ExpenseCategory } from "../types";
import { formatCurrency, formatDate } from "../utils/whatsapp";

const ExpensesPage = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    category_id: "",
    title: "",
    amount: "",
    payment_mode: "Cash" as "Cash" | "UPI" | "Online",
    expense_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set("month", monthFilter);
      if (categoryFilter !== "all") qs.set("category_id", categoryFilter);
      const [expRes, catRes] = await Promise.all([
        api.get<Expense[]>(`/expenses?${qs.toString()}`),
        api.get<ExpenseCategory[]>("/expenses/categories"),
      ]);
      setExpenses(expRes);
      setCategories(catRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load expenses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [monthFilter, categoryFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      category_id: "",
      title: "",
      amount: "",
      payment_mode: "Cash",
      expense_date: new Date().toISOString().slice(0, 10),
      notes: "",
    });
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setForm({
      category_id: exp.category_id ? String(exp.category_id) : "",
      title: exp.title,
      amount: String(exp.amount ?? ""),
      payment_mode: exp.payment_mode,
      expense_date: exp.expense_date ? exp.expense_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: exp.notes || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        category_id: form.category_id ? Number(form.category_id) : null,
        amount: Number(form.amount),
      };
      if (editing) {
        await api.put(`/expenses/${editing.id}`, payload);
        toast.success("Expense updated");
      } else {
        await api.post("/expenses", payload);
        toast.success("Expense added");
      }
      setModalOpen(false);
      setEditing(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/expenses/${deleteTarget.id}`);
      toast.success("Expense deleted");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  const columns: TableColumn<Expense>[] = [
    { key: "expense_date", label: "Date", render: (r) => formatDate(r.expense_date) },
    { key: "category_name", label: "Category", render: (r) => r.category_name || "Uncategorized" },
    { key: "title", label: "Description" },
    { key: "amount", label: "Amount", render: (r) => formatCurrency(r.amount) },
    {
      key: "payment_mode",
      label: "Mode",
      render: (r) => <Badge tone="neutral">{r.payment_mode}</Badge>,
    },
    { key: "notes", label: "Notes", render: (r) => r.notes || "-" },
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
        title="Expenses"
        subtitle="Track library expenditures like rent, electricity, Wi-Fi, water, and maintenance"
        actions={
          <Button icon={<Icon name="plus" size={16} />} onClick={openAdd}>
            Add Expense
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
          }}
        >
          <Input
            label="Month"
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          />
          <Select
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { label: "All Categories", value: "all" },
              ...categories.map((c) => ({ label: c.name, value: String(c.id) })),
            ]}
          />
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={columns}
            data={expenses}
            keyField="id"
            emptyMessage="No expenses recorded for this month"
          />
        )}
      </Card>

      {modalOpen && (
        <Modal
          title={editing ? "Edit Expense" : "Add Expense"}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          size="md"
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
            <FormSection title="Expense Details">
              <FormGrid>
                <Select
                  label="Category"
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  placeholder="Select Category"
                  options={categories.map((c) => ({ label: c.name, value: String(c.id) }))}
                />
                <Input
                  label="Title / Description"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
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
                  label="Date"
                  type="date"
                  required
                  value={form.expense_date}
                  onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                />
                <Input
                  label="Notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </FormGrid>
            </FormSection>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saving}>
                Save Expense
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Expense"
          message={`Delete "${deleteTarget.title}" (${formatCurrency(deleteTarget.amount)})?`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

export default ExpensesPage;
