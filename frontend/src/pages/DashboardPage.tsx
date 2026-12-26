import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { api } from "../api/client";
import {
  Badge,
  Button,
  Card,
  Icon,
  PageHeader,
  Spinner,
  StatCard,
  Table,
  type TableColumn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { DashboardSummary } from "../types";
import { buildWhatsAppUrl, fillTemplate, formatCurrency, formatDate } from "../utils/whatsapp";
import styles from "./DashboardPage.module.css";

type DueStudent = DashboardSummary["due_students"][number];

const DashboardPage = () => {
  const { settings } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardSummary>("/dashboard/summary")
      .then(setData)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (!data) return null;

  const todayStr = new Date().toISOString().slice(0, 10);

  const maxTrendVal = Math.max(
    1,
    ...data.monthly_trend.flatMap((m) => [m.income, m.expenditure, Math.max(0, m.saving)])
  );

  const handleWhatsAppReminder = (student: DueStudent) => {
    const template =
      settings?.whatsapp_reminder_template ||
      "Hello {name}, your library fee of Rs.{amount} for Seat {seatNo} ({shift}) is due on {dueDate}.";
    const msg = fillTemplate(template, {
      name: student.name,
      libraryName: settings?.library_name || "The Paathshala Digital Library",
      amount: student.fee_amount,
      seatNo: student.seat_number || "-",
      shift: student.shift_name || "-",
      dueDate: formatDate(student.next_due_date),
    });
    window.open(buildWhatsAppUrl(student.mobile, msg), "_blank", "noopener,noreferrer");
  };

  const columns: TableColumn<DueStudent>[] = [
    { key: "seat_number", label: "Seat No", render: (r) => r.seat_number || "-" },
    { key: "name", label: "Student Name" },
    { key: "shift_name", label: "Shift", render: (r) => r.shift_name || "-" },
    { key: "mobile", label: "Mobile" },
    { key: "fee_amount", label: "Fee Amount", render: (r) => formatCurrency(r.fee_amount) },
    {
      key: "next_due_date",
      label: "Due Date",
      render: (r) => {
        const isOverdue = r.next_due_date.slice(0, 10) < todayStr;
        return (
          <Badge tone={isOverdue ? "danger" : "warning"} dot>
            {formatDate(r.next_due_date)}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <Button size="sm" variant="outline" onClick={() => handleWhatsAppReminder(r)}>
            WhatsApp
          </Button>
          <Button size="sm" onClick={() => navigate(`/payments?studentId=${r.id}`)}>
            Collect Fee
          </Button>
        </div>
      ),
    },
  ];

  const totalMonthIncome = Math.max(1, data.monthly_income);

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <PageHeader
        title="Dashboard"
        subtitle={`${settings?.library_name || "The Paathshala Digital Library"} • Director: ${settings?.director_name || "Sudhanshu Kr. Ray"} • Manager: ${settings?.manager_name || "Chandrabhushan Dubey"}`}
        actions={
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <Button
              variant="outline"
              icon={<Icon name="plus" size={16} />}
              onClick={() => navigate("/expenses")}
            >
              Add Expense
            </Button>
            <Button
              icon={<Icon name="plus" size={16} />}
              onClick={() => navigate("/students")}
            >
              New Admission
            </Button>
          </div>
        }
      />

      <div className={`${styles.statsGrid} erp-two-up-sm`}>
        <StatCard
          label="Active Students"
          value={data.active_students}
          icon={<Icon name="users" size={22} />}
        />
        <StatCard
          label="Seat Occupancy"
          value={`${data.occupied_seats} / ${data.total_seats} (${data.occupancy_rate}%)`}
          icon={<Icon name="grid" size={22} />}
        />
        <StatCard
          label="Today's Collection"
          value={formatCurrency(data.today_income)}
          icon={<Icon name="wallet" size={22} />}
        />
        <StatCard
          label="Monthly Income"
          value={formatCurrency(data.monthly_income)}
          icon={<Icon name="star" size={22} />}
        />
        <StatCard
          label="Monthly Expenditure"
          value={formatCurrency(data.monthly_expenditure)}
          icon={<Icon name="badge" size={22} />}
        />
        <StatCard
          label="Monthly Saving"
          value={formatCurrency(data.monthly_saving)}
          icon={<Icon name="check" size={22} />}
        />
        <StatCard
          label="Overdue Fees"
          value={data.overdue_count}
          icon={<Icon name="alert" size={22} />}
        />
        <StatCard
          label="Waiting Enquiries"
          value={data.waiting_enquiries}
          icon={<Icon name="phone" size={22} />}
        />
      </div>

      <div className={styles.chartsRow}>
        <Card
          title="6-Month Financial Trend"
          subtitle="Income, Expenditure & Saving comparison"
          action={
            <Button size="sm" variant="outline" onClick={() => navigate("/reports")}>
              Full Report
            </Button>
          }
        >
          <div className={styles.chartLegend}>
            <span className={styles.legendItem}>
              <span className={`${styles.dot} ${styles.barIncome}`} />
              Income
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.dot} ${styles.barExpense}`} />
              Expenditure
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.dot} ${styles.barSaving}`} />
              Saving
            </span>
          </div>

          <div className={styles.barChart}>
            {data.monthly_trend.map((m) => (
              <div key={m.month} className={styles.barGroup}>
                <div className={styles.barsWrap}>
                  <div
                    className={`${styles.bar} ${styles.barIncome}`}
                    style={{ height: `${Math.round((m.income / maxTrendVal) * 100)}%` }}
                    title={`Income: ${formatCurrency(m.income)}`}
                  />
                  <div
                    className={`${styles.bar} ${styles.barExpense}`}
                    style={{ height: `${Math.round((m.expenditure / maxTrendVal) * 100)}%` }}
                    title={`Expenditure: ${formatCurrency(m.expenditure)}`}
                  />
                  <div
                    className={`${styles.bar} ${styles.barSaving}`}
                    style={{
                      height: `${Math.round((Math.max(0, m.saving) / maxTrendVal) * 100)}%`,
                    }}
                    title={`Saving: ${formatCurrency(m.saving)}`}
                  />
                </div>
                <span className={styles.barLabel}>{m.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <div style={{ display: "grid", gap: "1rem" }}>
          <Card
            title="Shift-Wise Students"
            action={
              <Button size="sm" variant="ghost" onClick={() => navigate("/seats")}>
                Seat Matrix
              </Button>
            }
          >
            <div className={styles.progressList}>
              {data.shift_occupancy.map((sh) => {
                const pct =
                  data.total_seats > 0
                    ? Math.min(100, Math.round((sh.student_count / data.total_seats) * 100))
                    : 0;
                return (
                  <div key={sh.id} className={styles.progressRow}>
                    <div className={styles.progressHeader}>
                      <span>
                        {sh.shift_name} ({sh.start_time}–{sh.end_time})
                      </span>
                      <span>
                        {sh.student_count} / {data.total_seats}
                      </span>
                    </div>
                    <div className={styles.progressTrack}>
                      <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="This Month's Payment Modes">
            <div className={styles.progressList}>
              {data.payment_mode_split.length === 0 ? (
                <span style={{ color: "var(--erp-text-muted)", fontSize: "0.88rem" }}>
                  No payments recorded this month yet.
                </span>
              ) : (
                data.payment_mode_split.map((pm) => {
                  const pct = Math.round((pm.total / totalMonthIncome) * 100);
                  return (
                    <div key={pm.payment_mode} className={styles.progressRow}>
                      <div className={styles.progressHeader}>
                        <span>{pm.payment_mode}</span>
                        <span>
                          {formatCurrency(pm.total)} ({pct}%)
                        </span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={`${styles.progressFill} ${styles.progressFillGold}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card
        title="Fee Reminders (Due & Overdue)"
        subtitle="Students whose fee is overdue or due within the next 5 days"
        action={
          <Button variant="outline" size="sm" onClick={() => navigate("/students")}>
            View All Students
          </Button>
        }
      >
        <Table
          columns={columns}
          data={data.due_students}
          keyField="id"
          emptyMessage="No pending or upcoming fee dues!"
          defaultPageSize={10}
        />
      </Card>
    </div>
  );
};

export default DashboardPage;
