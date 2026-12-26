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
import type { Enquiry, Shift } from "../types";
import { formatDate } from "../utils/whatsapp";

const EnquiriesPage = () => {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Enquiry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Enquiry | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    mobile: "",
    preferred_shift_id: "",
    notes: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [enqRes, shiftRes] = await Promise.all([
        api.get<Enquiry[]>("/enquiries"),
        api.get<Shift[]>("/shifts"),
      ]);
      setEnquiries(enqRes);
      setShifts(shiftRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load enquiries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: "", mobile: "", preferred_shift_id: "", notes: "" });
    setModalOpen(true);
  };

  const openEdit = (enq: Enquiry) => {
    setEditing(enq);
    setForm({
      name: enq.name,
      mobile: enq.mobile,
      preferred_shift_id: enq.preferred_shift_id ? String(enq.preferred_shift_id) : "",
      notes: enq.notes || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        preferred_shift_id: form.preferred_shift_id ? Number(form.preferred_shift_id) : null,
      };
      if (editing) {
        await api.put(`/enquiries/${editing.id}`, payload);
        toast.success("Enquiry updated");
      } else {
        await api.post("/enquiries", payload);
        toast.success("Enquiry added");
      }
      setModalOpen(false);
      setEditing(null);
      setForm({ name: "", mobile: "", preferred_shift_id: "", notes: "" });
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save enquiry");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (enq: Enquiry, status: Enquiry["status"]) => {
    try {
      await api.put(`/enquiries/${enq.id}`, { status });
      toast.success("Status updated");
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/enquiries/${deleteTarget.id}`);
      toast.success("Enquiry deleted");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  const columns: TableColumn<Enquiry>[] = [
    { key: "created_at", label: "Date", render: (r) => formatDate(r.created_at) },
    { key: "name", label: "Name" },
    { key: "mobile", label: "Mobile" },
    { key: "preferred_shift_name", label: "Preferred Shift", render: (r) => r.preferred_shift_name || "-" },
    { key: "notes", label: "Notes", render: (r) => r.notes || "-" },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <Badge
          tone={
            r.status === "converted"
              ? "success"
              : r.status === "waiting"
              ? "warning"
              : "neutral"
          }
          dot
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          {r.status === "waiting" && (
            <Button size="sm" variant="outline" onClick={() => updateStatus(r, "converted")}>
              Mark Converted
            </Button>
          )}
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
        title="Enquiries & Waiting List"
        subtitle="Track interested students when seats are full"
        actions={
          <Button icon={<Icon name="plus" size={16} />} onClick={openAdd}>
            Add Enquiry
          </Button>
        }
      />

      <Card>
        {loading ? (
          <Spinner />
        ) : (
          <Table
            columns={columns}
            data={enquiries}
            keyField="id"
            emptyMessage="No enquiries yet"
          />
        )}
      </Card>

      {modalOpen && (
        <Modal
          title={editing ? "Edit Enquiry" : "New Enquiry"}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          size="md"
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
            <FormSection title="Enquiry Details">
              <FormGrid>
                <Input
                  label="Student Name"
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
                <Select
                  label="Preferred Shift"
                  value={form.preferred_shift_id}
                  onChange={(e) => setForm({ ...form, preferred_shift_id: e.target.value })}
                  placeholder="Any Shift"
                  options={shifts.map((s) => ({ label: s.name, value: String(s.id) }))}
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
                Save Enquiry
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Enquiry"
          message={`Delete enquiry for ${deleteTarget.name}?`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};

export default EnquiriesPage;
