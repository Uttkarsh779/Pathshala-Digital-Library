import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { api } from "../api/client";
import {
  Button,
  Card,
  FormGrid,
  FormSection,
  Icon,
  Input,
  Modal,
  PageHeader,
  Spinner,
  Table,
  type TableColumn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { ExpenseCategory, LibrarySettings, Shift } from "../types";

const SettingsPage = () => {
  const { refreshSettings } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [profile, setProfile] = useState<Partial<LibrarySettings>>({});
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);

  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [newShift, setNewShift] = useState({
    name: "",
    start_time: "06:00",
    end_time: "12:00",
    default_fee: "500",
  });

  const [newCategoryName, setNewCategoryName] = useState("");
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settingsRes, shiftsRes, catsRes] = await Promise.all([
        api.get<LibrarySettings>("/settings"),
        api.get<Shift[]>("/shifts"),
        api.get<ExpenseCategory[]>("/expenses/categories"),
      ]);
      setProfile(settingsRes);
      setShifts(shiftsRes);
      setCategories(catsRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { total_seats, seat_prefix, ...profileFields } = profile;
      await api.put("/settings", profileFields);
      await api.post("/seats/sync-count", {
        total_seats: Number(total_seats || 50),
        seat_prefix: seat_prefix || "",
      });
      await refreshSettings();
      toast.success("Library settings & seats updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update settings");
      await loadAll();
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddShift = () => {
    setEditingShift(null);
    setNewShift({ name: "", start_time: "06:00", end_time: "12:00", default_fee: "500" });
    setShiftModalOpen(true);
  };

  const openEditShift = (sh: Shift) => {
    setEditingShift(sh);
    setNewShift({
      name: sh.name,
      start_time: sh.start_time,
      end_time: sh.end_time,
      default_fee: String(sh.default_fee ?? 0),
    });
    setShiftModalOpen(true);
  };

  const handleAddShift = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...newShift,
        default_fee: Number(newShift.default_fee || 0),
      };
      if (editingShift) {
        await api.put(`/shifts/${editingShift.id}`, payload);
        toast.success("Shift updated");
      } else {
        await api.post("/shifts", payload);
        toast.success("Shift added");
      }
      setShiftModalOpen(false);
      setEditingShift(null);
      setNewShift({ name: "", start_time: "06:00", end_time: "12:00", default_fee: "500" });
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save shift");
    }
  };

  const handleDeleteShift = async (id: number) => {
    try {
      await api.del(`/shifts/${id}`);
      toast.success("Shift deleted");
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cannot delete shift");
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await api.post("/expenses/categories", { name: newCategoryName.trim() });
      toast.success("Category added");
      setNewCategoryName("");
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add category");
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await api.del(`/expenses/categories/${id}`);
      toast.success("Category deleted");
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete category");
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/auth/change-password", passwordForm);
      toast.success("Admin password updated");
      setPasswordForm({ currentPassword: "", newPassword: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    }
  };

  if (loading) return <Spinner />;

  const shiftColumns: TableColumn<Shift>[] = [
    { key: "name", label: "Shift Name" },
    { key: "start_time", label: "Start Time" },
    { key: "end_time", label: "End Time" },
    { key: "default_fee", label: "Default Fee (₹)" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          <Button size="sm" variant="ghost" onClick={() => openEditShift(r)}>
            Edit
          </Button>
          <Button size="sm" variant="danger" onClick={() => handleDeleteShift(r.id)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const categoryColumns: TableColumn<ExpenseCategory>[] = [
    { key: "name", label: "Category Name" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <Button size="sm" variant="danger" onClick={() => handleDeleteCategory(r.id)}>
          Delete
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <PageHeader
        title="Admin Settings"
        subtitle="Configure library profile, total seats, shifts, timings, expense categories, and WhatsApp templates"
      />

      <Card title="Library Profile, Seats & WhatsApp Templates">
        <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: "1rem" }}>
          <FormSection title="Library & Management Details">
            <FormGrid>
              <Input
                label="Library Name"
                value={profile.library_name || ""}
                onChange={(e) => setProfile({ ...profile, library_name: e.target.value })}
              />
              <Input
                label="Address"
                value={profile.address || ""}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
              <Input
                label="Director Name"
                value={profile.director_name || ""}
                onChange={(e) => setProfile({ ...profile, director_name: e.target.value })}
              />
              <Input
                label="Director Mobile"
                value={profile.director_mobile || ""}
                onChange={(e) => setProfile({ ...profile, director_mobile: e.target.value })}
              />
              <Input
                label="Manager Name"
                value={profile.manager_name || ""}
                onChange={(e) => setProfile({ ...profile, manager_name: e.target.value })}
              />
              <Input
                label="Manager Mobile"
                value={profile.manager_mobile || ""}
                onChange={(e) => setProfile({ ...profile, manager_mobile: e.target.value })}
              />
            </FormGrid>
          </FormSection>

          <FormSection title="Seat & Fee Configuration">
            <FormGrid>
              <Input
                label="Total Seats"
                type="number"
                value={profile.total_seats ?? 50}
                onChange={(e) => setProfile({ ...profile, total_seats: Number(e.target.value) })}
              />
              <Input
                label="Seat Prefix (Optional, e.g. S-)"
                value={profile.seat_prefix || ""}
                onChange={(e) => setProfile({ ...profile, seat_prefix: e.target.value })}
              />
              <Input
                label="Default Admission Fee (₹)"
                type="number"
                value={profile.admission_fee ?? 0}
                onChange={(e) => setProfile({ ...profile, admission_fee: Number(e.target.value) })}
              />
              <Input
                label="Receipt Prefix"
                value={profile.receipt_prefix || "PDL"}
                onChange={(e) => setProfile({ ...profile, receipt_prefix: e.target.value })}
              />
            </FormGrid>
          </FormSection>

          <FormSection title="WhatsApp Message Templates">
            <FormGrid columns={1}>
              <Input
                label="Fee Reminder Template"
                hint="Placeholders: {name}, {libraryName}, {amount}, {seatNo}, {shift}, {dueDate}"
                value={profile.whatsapp_reminder_template || ""}
                onChange={(e) =>
                  setProfile({ ...profile, whatsapp_reminder_template: e.target.value })
                }
              />
              <Input
                label="Payment Receipt Template"
                hint="Placeholders: {name}, {amount}, {paymentMode}, {seatNo}, {libraryName}, {receiptNo}, {dueDate}"
                value={profile.whatsapp_receipt_template || ""}
                onChange={(e) =>
                  setProfile({ ...profile, whatsapp_receipt_template: e.target.value })
                }
              />
            </FormGrid>
          </FormSection>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button type="submit" isLoading={savingProfile}>
              Save Settings & Sync Seats
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Shifts & Timings"
        action={
          <Button
            size="sm"
            icon={<Icon name="plus" size={16} />}
            onClick={openAddShift}
          >
            Add Shift
          </Button>
        }
      >
        <Table columns={shiftColumns} data={shifts} keyField="id" showPagination={false} />
      </Card>

      <Card title="Expense Categories">
        <form
          onSubmit={handleAddCategory}
          style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem", alignItems: "end" }}
        >
          <Input
            label="New Category Name"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g. Newspaper / Magazine"
          />
          <Button type="submit">Add Category</Button>
        </form>
        <Table columns={categoryColumns} data={categories} keyField="id" showPagination={false} />
      </Card>

      <Card title="Change Admin Password">
        <form onSubmit={handleChangePassword} style={{ display: "grid", gap: "1rem" }}>
          <FormGrid>
            <Input
              label="Current Password"
              type="password"
              required
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
              }
            />
            <Input
              label="New Password"
              type="password"
              required
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, newPassword: e.target.value })
              }
            />
          </FormGrid>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button type="submit" variant="outline">
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {shiftModalOpen && (
        <Modal
          title={editingShift ? "Edit Shift" : "Add Shift"}
          onClose={() => {
            setShiftModalOpen(false);
            setEditingShift(null);
          }}
          size="sm"
        >
          <form onSubmit={handleAddShift} style={{ display: "grid", gap: "1rem" }}>
            <Input
              label="Shift Name"
              required
              placeholder="e.g. Night Shift"
              value={newShift.name}
              onChange={(e) => setNewShift({ ...newShift, name: e.target.value })}
            />
            <Input
              label="Start Time"
              type="time"
              required
              value={newShift.start_time}
              onChange={(e) => setNewShift({ ...newShift, start_time: e.target.value })}
            />
            <Input
              label="End Time"
              type="time"
              required
              value={newShift.end_time}
              onChange={(e) => setNewShift({ ...newShift, end_time: e.target.value })}
            />
            <Input
              label="Default Monthly Fee (₹)"
              type="number"
              required
              value={newShift.default_fee}
              onChange={(e) => setNewShift({ ...newShift, default_fee: e.target.value })}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <Button type="button" variant="outline" onClick={() => setShiftModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Shift</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default SettingsPage;
