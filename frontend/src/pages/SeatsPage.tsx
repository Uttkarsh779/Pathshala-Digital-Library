import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { api } from "../api/client";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  Spinner,
} from "../components/ui";
import type { Seat, Shift } from "../types";
import { formatDate } from "../utils/whatsapp";
import styles from "./SeatsPage.module.css";

const SeatsPage = () => {
  const navigate = useNavigate();
  const [seats, setSeats] = useState<Seat[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [selectedShift, setSelectedShift] = useState<string>("all");
  const [selectedSeat, setSelectedSeat] = useState<Seat | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [seatsRes, shiftsRes] = await Promise.all([
        api.get<Seat[]>("/seats"),
        api.get<Shift[]>("/shifts"),
      ]);
      setSeats(seatsRes);
      setShifts(shiftsRes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load seats");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleMaintenance = async (seat: Seat) => {
    const nextStatus = seat.status === "available" ? "maintenance" : "available";
    try {
      await api.put(`/seats/${seat.id}`, { status: nextStatus });
      toast.success(`Seat ${seat.seat_number} marked as ${nextStatus}`);
      setSelectedSeat(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update seat");
    }
  };

  if (loading) return <Spinner />;

  const getVisibleOccupants = (seat: Seat) =>
    selectedShift === "all"
      ? seat.occupants
      : seat.occupants.filter((o) => String(o.shift_id) === selectedShift);

  const totalCount = seats.length;
  const maintenanceCount = seats.filter((s) => s.status === "maintenance").length;
  const occupiedCount = seats.filter(
    (s) => s.status !== "maintenance" && getVisibleOccupants(s).length > 0
  ).length;
  const vacantCount = totalCount - maintenanceCount - occupiedCount;

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <PageHeader
        title="Seats & Shifts Matrix"
        subtitle="Click any seat to view occupants, collect fees, or toggle maintenance"
      />

      {seats.length === 0 ? (
        <EmptyState
          title="No seats configured"
          description="Go to Settings to set your total number of seats."
        />
      ) : (
        <Card>
          <div className={styles.toolbar}>
            <div
              className={`${styles.shiftTabs} ${
                shifts.length % 2 === 1 ? styles.shiftTabsEvenTotal : ""
              }`}
            >
              <Button
                size="sm"
                variant={selectedShift === "all" ? "primary" : "outline"}
                onClick={() => setSelectedShift("all")}
              >
                All Shifts
              </Button>
              {shifts.map((sh) => (
                <Button
                  key={sh.id}
                  size="sm"
                  variant={selectedShift === String(sh.id) ? "primary" : "outline"}
                  onClick={() => setSelectedShift(String(sh.id))}
                >
                  {sh.name} ({sh.start_time}–{sh.end_time})
                </Button>
              ))}
            </div>

            <div className={styles.legend}>
              <Badge tone="success" dot>
                Vacant ({vacantCount})
              </Badge>
              <Badge tone="primary" dot>
                Occupied ({occupiedCount})
              </Badge>
              <Badge tone="warning" dot>
                Maintenance ({maintenanceCount})
              </Badge>
            </div>
          </div>

          <div className={styles.matrix}>
            {seats.map((seat) => {
              const occs = getVisibleOccupants(seat);
              const isMaintenance = seat.status === "maintenance";
              const isOccupied = occs.length > 0;

              let tileClass = styles.seatVacant;
              let subLabel = "Vacant";

              if (isMaintenance) {
                tileClass = styles.seatMaintenance;
                subLabel = "Maint.";
              } else if (isOccupied) {
                if (selectedShift === "all" && shifts.length > 1 && occs.length < shifts.length) {
                  tileClass = styles.seatPartial;
                  subLabel = `${occs.length}/${shifts.length} shifts`;
                } else {
                  tileClass = styles.seatOccupied;
                  subLabel = occs[0].name.split(" ")[0];
                }
              }

              return (
                <button
                  key={seat.id}
                  type="button"
                  className={`${styles.seatTile} ${tileClass}`}
                  onClick={() => setSelectedSeat(seat)}
                  title={`Seat ${seat.seat_number} — ${subLabel}`}
                >
                  <span className={styles.seatNumber}>{seat.seat_number}</span>
                  <span className={styles.seatSub}>{subLabel}</span>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {selectedSeat && (
        <Modal
          title={`Seat ${selectedSeat.seat_number}`}
          onClose={() => setSelectedSeat(null)}
          size="md"
        >
          <div style={{ display: "grid", gap: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Badge
                tone={
                  selectedSeat.status === "maintenance"
                    ? "warning"
                    : getVisibleOccupants(selectedSeat).length > 0
                    ? "primary"
                    : "success"
                }
                dot
              >
                {selectedSeat.status === "maintenance"
                  ? "Under Maintenance"
                  : getVisibleOccupants(selectedSeat).length > 0
                  ? "Occupied"
                  : "Vacant"}
              </Badge>

              <Button
                size="sm"
                variant="outline"
                onClick={() => toggleMaintenance(selectedSeat)}
              >
                {selectedSeat.status === "available" ? "Mark Maintenance" : "Mark Available"}
              </Button>
            </div>

            {selectedSeat.occupants.length === 0 ? (
              <div style={{ color: "var(--erp-text-muted)", fontSize: "0.92rem" }}>
                No students are currently assigned to Seat {selectedSeat.seat_number}.
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.6rem" }}>
                {selectedSeat.occupants.map((occ) => (
                  <div key={occ.id} className={styles.occupantCard}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{occ.name}</div>
                      <div style={{ fontSize: "0.82rem", color: "var(--erp-text-muted)" }}>
                        {occ.shift_name} ({occ.start_time}–{occ.end_time}) • {occ.mobile}
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "var(--erp-text-muted)" }}>
                        Next Due: {formatDate(occ.next_due_date)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => navigate(`/payments?studentId=${occ.id}`)}
                    >
                      Collect Fee
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <Button variant="outline" onClick={() => setSelectedSeat(null)}>
                Close
              </Button>
              <Button onClick={() => navigate("/students")}>
                Manage Students
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default SeatsPage;
