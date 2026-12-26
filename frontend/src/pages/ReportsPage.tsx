import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { api } from "../api/client";
import {
  Badge,
  Button,
  Card,
  Icon,
  Input,
  PageHeader,
  Spinner,
  StatCard,
  Table,
  type TableColumn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import type { Expense, MonthlyReport } from "../types";
import { formatCurrency, formatDate } from "../utils/whatsapp";

const ReportsPage = () => {
  const { settings } = useAuth();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<MonthlyReport>(`/reports/monthly?month=${month}`)
      .then(setReport)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [month]);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["Library", settings?.library_name || "The Paathshala Digital Library"],
      ["Director", `${settings?.director_name || "Sudhanshu Kr. Ray"} (${settings?.director_mobile || "9123446755"})`],
      ["Manager", `${settings?.manager_name || "Chandrabhushan Dubey"} (${settings?.manager_mobile || "7909048221"})`],
      ["Month", report.month],
      ["Income Amount", String(report.income_amount)],
      ["Expenditure Amount", String(report.expenditure_amount)],
      ["Saving Amount", String(report.saving_amount)],
      [],
      ["Date", "Category", "Description", "Mode", "Amount"],
      ...report.expenditure_report.map((e) => [
        e.expense_date.slice(0, 10),
        e.category_name || "Uncategorized",
        e.title,
        e.payment_mode,
        String(e.amount),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `monthly-report-${report.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = () => {
    if (!report) return;
    const win = window.open("", "_blank", "width=900,height=750");
    if (!win) {
      toast.error("Please allow pop-ups to print the monthly report.");
      return;
    }

    const libName = settings?.library_name || "The Paathshala Digital Library";
    const libAddress = settings?.address || "Keorhi, Kudra Parsathua Road 821108, Kaimur";
    const dirName = settings?.director_name || "Sudhanshu Kr. Ray";
    const dirMobile = settings?.director_mobile || "9123446755";
    const mgrName = settings?.manager_name || "Chandrabhushan Dubey";
    const mgrMobile = settings?.manager_mobile || "7909048221";
    const logoUrl = new URL("/logo.jpg", window.location.origin).href;

    const [yr, mo] = report.month.split("-");
    const monthLabel =
      yr && mo
        ? new Date(Number(yr), Number(mo) - 1, 1).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })
        : report.month;

    const expenseRowsHtml =
      report.expenditure_report.length === 0
        ? `<tr><td colspan="5" style="text-align:center;color:#6b6f76;padding:16px;">No expenditures recorded in this month.</td></tr>`
        : report.expenditure_report
            .map(
              (e) => `
          <tr>
            <td>${formatDate(e.expense_date)}</td>
            <td>${e.category_name || "Uncategorized"}</td>
            <td>${e.title}</td>
            <td>${e.payment_mode}</td>
            <td style="text-align:right;font-weight:600;">${formatCurrency(e.amount)}</td>
          </tr>`
            )
            .join("");

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Monthly Report - ${monthLabel}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 24px;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #17181c;
      background: #fff;
    }
    .sheet {
      max-width: 820px;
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
    .cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 12px;
    }
    .card {
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
    }
    .cardLabel { font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; }
    .cardVal { font-size: 17px; font-weight: 700; color: #0f172a; margin-top: 3px; }
    .split {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      padding: 8px 12px;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      font-size: 12px;
      margin-bottom: 16px;
    }
    h3 { font-size: 13.5px; margin: 0 0 8px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
    th {
      background: #f8fafc;
      font-weight: 700;
      color: #0f172a;
    }
    .totalRow td { font-weight: 700; background: #f8fafc; }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 28px;
      padding-top: 16px;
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
  <div class="sheet">
    <div class="header">
      <img src="${logoUrl}" alt="${libName}" class="logo" />
      <div>
        <div class="title">${libName}</div>
        <div class="addr">${libAddress}</div>
        <div class="contacts">Director: ${dirName} (${dirMobile}) • Manager: ${mgrName} (${mgrMobile})</div>
      </div>
    </div>
    <div class="subbar">
      <span>MONTHLY FINANCIAL REPORT</span>
      <span>Month: ${monthLabel}</span>
    </div>
    <div class="body">
      <div class="cards">
        <div class="card">
          <div class="cardLabel">1. Income Amount</div>
          <div class="cardVal">${formatCurrency(report.income_amount)}</div>
        </div>
        <div class="card">
          <div class="cardLabel">2. Expenditure Amount</div>
          <div class="cardVal">${formatCurrency(report.expenditure_amount)}</div>
        </div>
        <div class="card">
          <div class="cardLabel">3. Saving Amount</div>
          <div class="cardVal">${formatCurrency(report.saving_amount)}</div>
        </div>
      </div>

      <div class="split">
        <div><strong>Cash Income:</strong><br />${formatCurrency(report.cash_income)}</div>
        <div><strong>Online/UPI Income:</strong><br />${formatCurrency(report.online_income)}</div>
        <div><strong>Cash Expense:</strong><br />${formatCurrency(report.cash_expenditure)}</div>
        <div><strong>Online/UPI Expense:</strong><br />${formatCurrency(report.online_expenditure)}</div>
      </div>

      <h3>4. Expenditure Report</h3>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Category</th>
            <th>Expenditure Details</th>
            <th>Mode</th>
            <th style="text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${expenseRowsHtml}
          <tr class="totalRow">
            <td colspan="4" style="text-align:right;">Total Expenditure</td>
            <td style="text-align:right;">${formatCurrency(report.expenditure_amount)}</td>
          </tr>
        </tbody>
      </table>

      <div class="footer">
        <span>Generated on ${formatDate(new Date().toISOString())}</span>
        <span class="sig">Director / Manager Signature</span>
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

  const columns: TableColumn<Expense>[] = [
    { key: "expense_date", label: "Date", render: (r) => formatDate(r.expense_date) },
    { key: "category_name", label: "Category", render: (r) => r.category_name || "Uncategorized" },
    { key: "title", label: "Expenditure Details" },
    {
      key: "payment_mode",
      label: "Mode",
      render: (r) => <Badge tone="neutral">{r.payment_mode}</Badge>,
    },
    { key: "amount", label: "Amount", render: (r) => formatCurrency(r.amount) },
  ];

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <PageHeader
        title="Monthly Report"
        subtitle={`${settings?.library_name || "The Paathshala Digital Library"} • Director: ${settings?.director_name || "Sudhanshu Kr. Ray"} • Manager: ${settings?.manager_name || "Chandrabhushan Dubey"}`}
        actions={
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "end", flexWrap: "wrap" }}>
            <Input
              label="Select Month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <Button
              variant="outline"
              icon={<Icon name="download" size={16} />}
              onClick={exportCsv}
            >
              Export CSV
            </Button>
            <Button icon={<Icon name="printer" size={16} />} onClick={handlePrintReport}>
              Print
            </Button>
          </div>
        }
      />

      {loading || !report ? (
        <Spinner />
      ) : (
        <>
          <div
            className="erp-two-up-sm"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "1rem",
            }}
          >
            <StatCard
              label="1. Income Amount"
              value={formatCurrency(report.income_amount)}
              icon={<Icon name="wallet" size={22} />}
            />
            <StatCard
              label="2. Expenditure Amount"
              value={formatCurrency(report.expenditure_amount)}
              icon={<Icon name="badge" size={22} />}
            />
            <StatCard
              label="3. Saving Amount"
              value={formatCurrency(report.saving_amount)}
              icon={<Icon name="star" size={22} />}
            />
          </div>

          <Card title="Cash vs Online Summary">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "1rem",
              }}
            >
              <div>
                <strong>Cash Income:</strong> {formatCurrency(report.cash_income)}
              </div>
              <div>
                <strong>Online / UPI Income:</strong> {formatCurrency(report.online_income)}
              </div>
              <div>
                <strong>Cash Expenditure:</strong> {formatCurrency(report.cash_expenditure)}
              </div>
              <div>
                <strong>Online / UPI Expenditure:</strong> {formatCurrency(report.online_expenditure)}
              </div>
            </div>
          </Card>

          <Card
            title="4. Expenditure Report"
            subtitle={`Detailed list of all expenses in ${report.month}`}
          >
            <Table
              columns={columns}
              data={report.expenditure_report}
              keyField="id"
              emptyMessage="No expenditures recorded in this month"
            />
          </Card>
        </>
      )}
    </div>
  );
};

export default ReportsPage;
