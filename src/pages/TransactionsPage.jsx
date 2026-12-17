import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, CheckCircle2, Clock, Search, X, XCircle } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { PAYMENT_METHODS } from '../services/billingService';
import { roundCurrency } from '../utils/calculations';
import { getDateRangeBounds, isWithinDateBounds } from '../utils/dateFilters';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function TransactionsPage() {
  const { state } = useHRC();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('invoice') || '');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hasDates = Boolean(startDate || endDate);
    const bounds = hasDates
      ? getDateRangeBounds('custom', startDate, endDate)
      : { start: null, end: null };

    return state.transactions.filter((txn) => {
      if (statusFilter !== 'All' && txn.status !== statusFilter) return false;
      if (methodFilter !== 'All' && txn.paymentMethod !== methodFilter) return false;
      if (hasDates && !isWithinDateBounds(txn.transactionDate, bounds.start, bounds.end))
        return false;

      if (q) {
        const match =
          txn.id.toLowerCase().includes(q) ||
          txn.invoiceId.toLowerCase().includes(q) ||
          txn.invoiceNumber.toLowerCase().includes(q) ||
          (txn.customerName || '').toLowerCase().includes(q) ||
          (txn.referenceCode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [state.transactions, search, statusFilter, methodFilter, startDate, endDate]);

  const paidTotal = roundCurrency(
    filteredTransactions
      .filter((t) => t.status === 'Paid')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
  const pendingCount = filteredTransactions.filter((t) => t.status === 'Pending').length;
  const failedCount = filteredTransactions.filter((t) => t.status === 'Failed').length;

  const hasFilters =
    search || statusFilter !== 'All' || methodFilter !== 'All' || startDate || endDate;

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setMethodFilter('All');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Transactions Listed"
          value={filteredTransactions.length}
          subtitle="Total payment attempts"
          icon={ArrowLeftRight}
          tone="indigo"
        />
        <StatCard
          title="Paid Volume"
          value={formatCurrency(paidTotal)}
          subtitle="Completed settlements only"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={pendingCount}
          subtitle="Awaiting settlement"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Failed Attempts"
          value={failedCount}
          subtitle="Excluded from revenue"
          icon={XCircle}
          tone="rose"
        />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TXN ID, Invoice #, Customer, or Ref..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          aria-label="Filter by payment method"
        >
          <option value="All">All Methods</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          aria-label="Filter by status"
        >
          <option value="All">All Statuses</option>
          <option value="Paid">Completed (Paid)</option>
          <option value="Pending">Pending</option>
          <option value="Failed">Failed</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          aria-label="Start date"
        />

        <div className="flex gap-2">
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="End date"
          />
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-300 px-2.5 text-slate-500 hover:bg-slate-50"
              title="Clear filters"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredTransactions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions found"
              description="No payment transactions match your current search and filter criteria."
              action={
                hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear Filters
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Invoice ID</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Transaction Date</th>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Transaction Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{txn.id}</p>
                      <p className="font-mono text-[11px] text-slate-400">{txn.referenceCode}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/invoices/${txn.invoiceId}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {txn.invoiceNumber}
                      </Link>
                      <p className="text-[11px] text-slate-400">{txn.invoiceId}</p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {txn.customerName || 'Guest'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDateTime(txn.transactionDate)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {txn.paymentMethod}
                      {txn.failureReason && (
                        <p className="text-[11px] font-normal text-rose-600">{txn.failureReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(txn.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        status={txn.status}
                        label={txn.status === 'Paid' ? 'Completed' : txn.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
