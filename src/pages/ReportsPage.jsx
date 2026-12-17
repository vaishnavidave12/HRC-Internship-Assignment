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
  Calendar,
  Download,
  IndianRupee,
  Search,
  ShoppingBag,
  TrendingUp,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { computeSalesReport } from '../services/reportService';
import { exportToCsv } from '../utils/csvExport';
import { getDateRangeBounds } from '../utils/dateFilters';
import { formatCurrency, formatDateTime, toISODateInput } from '../utils/formatters';

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'last7', label: 'Last 7 Days' },
  { key: 'last30', label: 'Last 30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
  { key: 'custom', label: 'Custom Date Range' },
];

const REPORT_TABS = [
  { key: 'daily', label: 'Daily Sales' },
  { key: 'weekly', label: 'Weekly Revenue' },
  { key: 'monthly', label: 'Monthly Revenue' },
  { key: 'products', label: 'Product-wise Sales' },
  { key: 'methods', label: 'Payment Methods' },
  { key: 'orderTypes', label: 'Order Types' },
];

const PIE_COLORS = ['#4f46e5', '#10b981', '#0ea5e9', '#f59e0b', '#6366f1'];

export function ReportsPage() {
  const { state, notify } = useHRC();

  const [rangeKey, setRangeKey] = useState('all');
  const [customStart, setCustomStart] = useState(() => toISODateInput());
  const [customEnd, setCustomEnd] = useState(() => toISODateInput());
  const [activeReport, setActiveReport] = useState('daily');

  const [tableSearch, setTableSearch] = useState('');
  const [tableOrderType, setTableOrderType] = useState('All');
  const [tableStatus, setTableStatus] = useState('All');

  const bounds = useMemo(
    () => getDateRangeBounds(rangeKey, customStart, customEnd),
    [rangeKey, customStart, customEnd]
  );

  const report = useMemo(
    () => computeSalesReport(state.invoices, state.transactions, bounds),
    [state.invoices, state.transactions, bounds]
  );

  const filteredSalesRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return report.filteredInvoices.filter((inv) => {
      if (tableOrderType !== 'All' && (inv.orderType || 'Restaurant') !== tableOrderType) {
        return false;
      }
      if (tableStatus !== 'All' && inv.paymentStatus !== tableStatus) {
        return false;
      }
      if (q) {
        const hit =
          inv.id.toLowerCase().includes(q) ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.orderType || '').toLowerCase().includes(q) ||
          (inv.paymentMethod || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [report.filteredInvoices, tableSearch, tableOrderType, tableStatus]);

  const handleExportSalesCsv = () => {
    if (!filteredSalesRows.length) {
      notify('warning', 'No filtered sales report rows available to export.');
      return;
    }
    exportToCsv(
      'sales-report.csv',
      [
        'Invoice ID',
        'Invoice Number',
        'Date',
        'Customer Name',
        'Order Type',
        'Room / Table',
        'Subtotal (INR)',
        'Discount (INR)',
        'GST / Tax (INR)',
        'Total Amount (INR)',
        'Payment Method',
        'Payment Status',
      ],
      filteredSalesRows.map((inv) => [
        inv.id,
        inv.invoiceNumber,
        formatDateTime(inv.invoiceDate),
        inv.customerName,
        inv.orderType || 'Restaurant',
        inv.sourceLabel || 'Counter',
        inv.subtotal,
        inv.discountAmount,
        inv.taxAmount,
        inv.grandTotal,
        inv.paymentMethod,
        inv.paymentStatus,
      ])
    );
    notify('success', `Exported ${filteredSalesRows.length} rows to sales-report.csv.`);
  };

  const hasTableFilters = tableSearch || tableOrderType !== 'All' || tableStatus !== 'All';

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
          onClick={handleExportSalesCsv}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* Primary Revenue Summary (Filtered Range) */}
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
          subtitle="Collected paid revenue"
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

      {/* Period Revenue Snapshot: Today / Weekly / Monthly */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(report.summary.todayRevenue)}
          subtitle="Collected today across all outlets"
          icon={Calendar}
          tone="emerald"
        />
        <StatCard
          title="Weekly Revenue"
          value={formatCurrency(report.summary.weeklyRevenue)}
          subtitle="Last 7 days collected total"
          icon={Calendar}
          tone="indigo"
        />
        <StatCard
          title="Monthly Revenue"
          value={formatCurrency(report.summary.monthlyRevenue)}
          subtitle="Current calendar month"
          icon={Calendar}
          tone="slate"
        />
      </div>

      {/* 6 Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Daily Sales Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">1. Daily Sales Chart</h3>
            <p className="text-xs text-slate-500">Collected revenue per day from Paid transactions</p>
          </div>
          {report.dailySalesSeries.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No paid sales in this period"
              description="Adjust the date filter or process a Paid invoice to view the daily trend."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <LineChart data={report.dailySalesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Revenue']} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    name="Daily Revenue"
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

        {/* 2. Weekly Revenue Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">2. Weekly Revenue Chart</h3>
            <p className="text-xs text-slate-500">Collected revenue aggregated by calendar week</p>
          </div>
          {report.weeklySalesSeries.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No weekly revenue recorded"
              description="No paid transactions fall inside the selected date filter."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <BarChart data={report.weeklySalesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Weekly Revenue']} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar name="Weekly Revenue" dataKey="revenue" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 3. Monthly Revenue Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">3. Monthly Revenue Chart</h3>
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
                  <Tooltip formatter={(val) => [formatCurrency(val), 'Monthly Revenue']} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar name="Monthly Revenue" dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 4. Sales Comparison Chart (Paid vs Pending vs Failed by Outlet) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              4. Sales Comparison Chart (By Outlet &amp; Status)
            </h3>
            <p className="text-xs text-slate-500">
              Compare Paid revenue vs Pending and Failed amounts across Restaurant, Café, and Hotel
            </p>
          </div>
          {report.filteredInvoices.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No invoice data in range"
              description="Adjust the date filter to compare outlet billing performance."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <BarChart data={report.orderTypeReport}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="orderType" tick={{ fontSize: 11, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar name="Paid Revenue" dataKey="paidRevenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar name="Pending" dataKey="pendingAmount" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar name="Failed" dataKey="failedAmount" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 5. Payment Method Distribution (Pie Chart) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              5. Payment Method Distribution
            </h3>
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

        {/* 6. Order Type Distribution (Restaurant / Café / Hotel) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              6. Order Type Distribution (Restaurant / Café / Hotel)
            </h3>
            <p className="text-xs text-slate-500">Collected Paid revenue share across hospitality segments</p>
          </div>
          {report.orderTypeChartData.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No order type revenue data"
              description="Complete paid invoices to view Restaurant, Café, and Hotel revenue share."
            />
          ) : (
            <div className="w-full" style={{ height: 256 }}>
              <ResponsiveContainer width="100%" height={256}>
                <PieChart>
                  <Pie
                    data={report.orderTypeChartData}
                    dataKey="paidRevenue"
                    nameKey="orderType"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {report.orderTypeChartData.map((entry, idx) => (
                      <Cell key={entry.orderType} fill={PIE_COLORS[(idx + 1) % PIE_COLORS.length]} />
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

      {/* Sales Report Table (Search + Filters + CSV Export) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Sales Report Table ({filteredSalesRows.length})
            </h3>
            <p className="text-xs text-slate-500">
              Search and filter invoices in the selected period; Export CSV downloads these exact rows
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportSalesCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Filtered CSV
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search Invoice ID, #, customer, or payment method..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={tableOrderType}
            onChange={(e) => setTableOrderType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="Filter report by order type"
          >
            <option value="All">All Order Types</option>
            <option value="Restaurant">Restaurant</option>
            <option value="Café">Café</option>
            <option value="Hotel">Hotel</option>
          </select>

          <div className="flex gap-2">
            <select
              value={tableStatus}
              onChange={(e) => setTableStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              aria-label="Filter report by status"
            >
              <option value="All">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
            </select>
            {hasTableFilters && (
              <button
                type="button"
                onClick={() => {
                  setTableSearch('');
                  setTableOrderType('All');
                  setTableStatus('All');
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 text-slate-500 hover:bg-slate-50"
                title="Clear table filters"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredSalesRows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={BarChart3}
                title="No sales records match your filters"
                description="Try adjusting the date range, search term, or status filter."
              />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invoice ID</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Order Type</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSalesRows.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        {inv.invoiceNumber}
                      </Link>
                      <p className="text-[11px] text-slate-400">{inv.id}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTime(inv.invoiceDate)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{inv.customerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {inv.orderType || 'Restaurant'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {inv.paymentMethod}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Detailed Tabular Analytics Breakdown */}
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

          {activeReport === 'orderTypes' && (
            <ReportTable
              emptyText="No order type breakdown available."
              headers={['Order Type', 'Total Invoices', 'Paid Invoices', 'Pending Amount', 'Paid Revenue']}
              rows={report.orderTypeReport.map((r) => [
                r.orderType,
                r.totalCount,
                r.paidCount,
                formatCurrency(r.pendingAmount),
                formatCurrency(r.paidRevenue),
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
