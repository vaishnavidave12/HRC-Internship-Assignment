import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeftRight,
  BarChart3,
  Download,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { useHRC } from '../context/HRCContext';
import { computeSalesReport } from '../services/reportService';
import { exportToCsv } from '../utils/csvExport';
import { getDateRangeBounds } from '../utils/dateFilters';
import { formatCurrency, toISODateInput } from '../utils/formatters';

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
  { key: 'custom', label: 'Custom Date Range' },
];

const REPORT_TABS = [
  { key: 'daily', label: 'Daily Sales' },
  { key: 'weekly', label: 'Weekly Sales' },
  { key: 'monthly', label: 'Monthly Sales' },
  { key: 'yearly', label: 'Yearly Sales' },
  { key: 'products', label: 'Product-wise Sales' },
  { key: 'methods', label: 'Payment Methods' },
  { key: 'revenue', label: 'Revenue Breakdown' },
];

const PIE_COLORS = ['#4f46e5', '#10b981', '#0ea5e9', '#f59e0b', '#6366f1'];

export function ReportsPage() {
  const { state, notify } = useHRC();

  const [rangeKey, setRangeKey] = useState('year');
  const [customStart, setCustomStart] = useState(() => toISODateInput());
  const [customEnd, setCustomEnd] = useState(() => toISODateInput());
  const [activeReport, setActiveReport] = useState('daily');

  const bounds = useMemo(
    () => getDateRangeBounds(rangeKey, customStart, customEnd),
    [rangeKey, customStart, customEnd]
  );

  const report = useMemo(
    () => computeSalesReport(state.invoices, state.transactions, bounds),
    [state.invoices, state.transactions, bounds]
  );

  const handleExportCsv = () => {
    const stamp = toISODateInput();
    if (activeReport === 'daily') {
      if (!report.dailySalesSeries.length) return notify('warning', 'No daily report rows to export.');
      exportToCsv(
        `hrc-daily-sales-${stamp}`,
        ['Date', 'Label', 'Paid Orders', 'Collected Revenue (INR)'],
        report.dailySalesSeries.map((r) => [r.key, r.label, r.orders, r.revenue])
      );
    } else if (activeReport === 'weekly') {
      if (!report.weeklySalesSeries.length) return notify('warning', 'No weekly report rows to export.');
      exportToCsv(
        `hrc-weekly-sales-${stamp}`,
        ['Week Start', 'Week Label', 'Paid Transactions', 'Collected Revenue (INR)'],
        report.weeklySalesSeries.map((r) => [r.key, r.label, r.count, r.revenue])
      );
    } else if (activeReport === 'monthly') {
      exportToCsv(
        `hrc-monthly-sales-${stamp}`,
        ['Month', 'Paid Transactions', 'Collected Revenue (INR)'],
        report.monthlyBuckets.map((r) => [r.month, r.transactions, r.revenue])
      );
    } else if (activeReport === 'yearly') {
      if (!report.yearlySalesSeries.length) return notify('warning', 'No yearly report rows to export.');
      exportToCsv(
        `hrc-yearly-sales-${stamp}`,
        ['Year', 'Paid Transactions', 'Collected Revenue (INR)'],
        report.yearlySalesSeries.map((r) => [r.label, r.count, r.revenue])
      );
    } else if (activeReport === 'products') {
      if (!report.productSalesSeries.length)
        return notify('warning', 'No product sales rows to export.');
      exportToCsv(
        `hrc-product-sales-${stamp}`,
        ['Product ID', 'Product Name', 'Units Sold', 'Sales Revenue (INR)'],
        report.productSalesSeries.map((r) => [r.productId, r.name, r.quantitySold, r.revenue])
      );
    } else if (activeReport === 'methods') {
      exportToCsv(
        `hrc-payment-method-report-${stamp}`,
        ['Payment Method', 'Paid Count', 'Pending Count', 'Failed Count', 'Collected Revenue (INR)'],
        report.paymentMethodReport.map((r) => [
          r.method,
          r.paidCount,
          r.pendingCount,
          r.failedCount,
          r.revenue,
        ])
      );
    } else {
      if (!report.paidInvoices.length) return notify('warning', 'No paid revenue invoices to export.');
      exportToCsv(
        `hrc-revenue-report-${stamp}`,
        ['Invoice #', 'Date', 'Customer', 'Method', 'Subtotal', 'Discount', 'Tax', 'Grand Total'],
        report.paidInvoices.map((inv) => [
          inv.invoiceNumber,
          inv.invoiceDate,
          inv.customerName,
          inv.paymentMethod,
          inv.subtotal,
          inv.discountAmount,
          inv.taxAmount,
          inv.grandTotal,
        ])
      );
    }
    notify('success', 'CSV report exported.');
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setRangeKey(preset.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                rangeKey === preset.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {preset.label}
            </button>
          ))}

          {rangeKey === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 pl-1">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                aria-label="Custom start date"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                aria-label="Custom end date"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Sales"
          value={report.summary.totalSalesCount}
          subtitle="Completed paid invoices"
          icon={ShoppingBag}
          tone="indigo"
        />
        <StatCard
          title="Total Revenue"
          value={formatCurrency(report.summary.totalRevenue)}
          subtitle="Excludes pending & failed"
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          title="Total Transactions"
          value={report.summary.totalTransactionsCount}
          subtitle={`${report.summary.paidCount} paid · ${report.summary.pendingCount} pending · ${report.summary.failedCount} failed`}
          icon={ArrowLeftRight}
          tone="amber"
        />
        <StatCard
          title="Average Order Value"
          value={formatCurrency(report.summary.averageOrderValue)}
          subtitle="Across paid orders"
          icon={TrendingUp}
          tone="slate"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Sales Overview Line Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Sales Overview (Daily Trend)</h3>
            <p className="text-xs text-slate-500">Collected revenue per day from Paid transactions</p>
          </div>
          {report.dailySalesSeries.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No paid sales in this period"
              description="Adjust the date filter or process a Paid invoice to view the sales trend."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <LineChart data={report.dailySalesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Revenue']} />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#4f46e5' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 2. Monthly Revenue Bar Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Monthly Revenue</h3>
            <p className="text-xs text-slate-500">Collected revenue aggregated by month</p>
          </div>
          {report.summary.totalRevenue === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No monthly revenue recorded"
              description="No paid transactions fall inside the selected date filter."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <BarChart data={report.monthlyBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Revenue']} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 3. Product-wise Sales Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Product-wise Sales</h3>
            <p className="text-xs text-slate-500">Top revenue-generating items from Paid invoices</p>
          </div>
          {report.productSalesSeries.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No product sales data"
              description="Complete a paid sale to populate product revenue rankings."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <BarChart
                  data={report.productSalesSeries.slice(0, 7)}
                  layout="vertical"
                  margin={{ left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Item Revenue']} />
                  <Bar dataKey="revenue" fill="#6366f1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 4. Payment Method Distribution Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Payment Method Distribution</h3>
            <p className="text-xs text-slate-500">Share of collected Paid revenue by payment channel</p>
          </div>
          {report.paymentMethodChartData.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No payment channel data"
              description="Paid transactions are required to display payment method shares."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <PieChart>
                  <Pie
                    data={report.paymentMethodChartData}
                    dataKey="revenue"
                    nameKey="method"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {report.paymentMethodChartData.map((entry, idx) => (
                      <Cell key={entry.method} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Detailed Tabular Reports (All 7 Report Views) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap gap-1.5">
            {REPORT_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveReport(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeReport === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">
            Pending ({formatCurrency(report.summary.pendingAmount)}) &amp; Failed (
            {formatCurrency(report.summary.failedAmount)}) excluded from collected revenue
          </span>
        </div>

        <div className="overflow-x-auto p-4">
          {activeReport === 'daily' && (
            <ReportTable
              emptyText="No daily paid sales for the selected range."
              headers={['Date', 'Day Label', 'Paid Orders', 'Collected Revenue']}
              rows={report.dailySalesSeries.map((r) => [
                r.key,
                r.label,
                r.orders,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'weekly' && (
            <ReportTable
              emptyText="No weekly paid sales for the selected range."
              headers={['Week Start', 'Period', 'Paid Transactions', 'Collected Revenue']}
              rows={report.weeklySalesSeries.map((r) => [
                r.key,
                r.label,
                r.count,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'monthly' && (
            <ReportTable
              emptyText="No monthly data available."
              headers={['Month', 'Paid Transactions', 'Collected Revenue']}
              rows={report.monthlyBuckets.map((r) => [
                r.month,
                r.transactions,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'yearly' && (
            <ReportTable
              emptyText="No yearly paid sales for the selected range."
              headers={['Year', 'Paid Transactions', 'Collected Revenue']}
              rows={report.yearlySalesSeries.map((r) => [
                r.label,
                r.count,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'products' && (
            <ReportTable
              emptyText="No product sales recorded in this period."
              headers={['Product ID', 'Product Name', 'Units Sold', 'Total Revenue']}
              rows={report.productSalesSeries.map((r) => [
                r.productId,
                r.name,
                r.quantitySold,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'methods' && (
            <ReportTable
              emptyText="No transaction attempts in this period."
              headers={['Method', 'Paid Txns', 'Pending Txns', 'Failed Txns', 'Collected Revenue']}
              rows={report.paymentMethodReport.map((r) => [
                r.method,
                r.paidCount,
                r.pendingCount,
                r.failedCount,
                formatCurrency(r.revenue),
              ])}
            />
          )}

          {activeReport === 'revenue' && (
            <ReportTable
              emptyText="No paid invoices in the selected range."
              headers={['Invoice #', 'Customer', 'Method', 'Subtotal', 'Discount', 'Tax', 'Collected Total']}
              rows={report.paidInvoices.map((inv) => [
                inv.invoiceNumber,
                inv.customerName,
                inv.paymentMethod,
                formatCurrency(inv.subtotal),
                formatCurrency(inv.discountAmount),
                formatCurrency(inv.taxAmount),
                formatCurrency(inv.grandTotal),
              ])}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function ReportTable({ headers, rows, emptyText }) {
  if (!rows.length) {
    return (
      <div className="py-6 text-center text-xs text-slate-500">{emptyText}</div>
    );
  }
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <tr>
          {headers.map((h) => (
            <th key={h} className="px-4 py-2.5">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row, rIdx) => (
          <tr key={rIdx} className="hover:bg-slate-50/70">
            {row.map((cell, cIdx) => (
              <td
                key={cIdx}
                className={`px-4 py-2.5 ${
                  cIdx === row.length - 1 ? 'font-semibold tabular-nums text-slate-900' : 'text-slate-700'
                }`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
