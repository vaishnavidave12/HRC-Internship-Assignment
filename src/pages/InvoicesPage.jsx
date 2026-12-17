import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Eye,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { PaymentMethodPanel } from '../components/billing/PaymentMethodPanel';
import { PrintableInvoice } from '../components/billing/PrintableInvoice';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { roundCurrency } from '../utils/calculations';
import { getDateRangeBounds, isWithinDateBounds } from '../utils/dateFilters';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function InvoicesPage() {
  const { state, retryOrSettleInvoice } = useHRC();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(() => searchParams.get('invoice') || '');
  const [statusFilter, setStatusFilter] = useState('All');
  const [orderTypeFilter, setOrderTypeFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [viewingInvoiceId, setViewingInvoiceId] = useState(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [simulatedOutcome, setSimulatedOutcome] = useState('Paid');

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hasDates = Boolean(startDate || endDate);
    const bounds = hasDates ? getDateRangeBounds('custom', startDate, endDate) : { start: null, end: null };

    return state.invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.paymentStatus !== statusFilter) return false;
      if (orderTypeFilter !== 'All' && (inv.orderType || 'Restaurant') !== orderTypeFilter)
        return false;
      if (hasDates && !isWithinDateBounds(inv.invoiceDate, bounds.start, bounds.end)) return false;

      if (q) {
        const match =
          inv.id.toLowerCase().includes(q) ||
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.orderType || '').toLowerCase().includes(q) ||
          (inv.sourceLabel || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [state.invoices, search, statusFilter, orderTypeFilter, startDate, endDate]);

  const filteredTotalAmount = useMemo(
    () =>
      roundCurrency(
        filteredInvoices.reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0)
      ),
    [filteredInvoices]
  );

  const viewingInvoice = useMemo(
    () => state.invoices.find((i) => i.id === viewingInvoiceId) || null,
    [state.invoices, viewingInvoiceId]
  );

  const payingInvoice = useMemo(
    () => state.invoices.find((i) => i.id === payingInvoiceId) || null,
    [state.invoices, payingInvoiceId]
  );

  const handleOpenPayModal = (inv) => {
    setPayingInvoiceId(inv.id);
    setPaymentMethod(inv.paymentMethod || 'UPI');
    setSimulatedOutcome('Paid');
  };

  const handleSettle = () => {
    if (!payingInvoice) return;
    const res = retryOrSettleInvoice({
      invoiceId: payingInvoice.id,
      paymentMethod,
      simulatedStatus: simulatedOutcome,
    });
    if (!res?.error) {
      setPayingInvoiceId(null);
    }
  };

  const handleQuickPrint = (inv) => {
    setViewingInvoiceId(inv.id);
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setOrderTypeFilter('All');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    search || statusFilter !== 'All' || orderTypeFilter !== 'All' || startDate || endDate;

  return (
    <div className="space-y-6">
      {/* Header & CTA */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            All Invoices ({filteredInvoices.length}) · Total {formatCurrency(filteredTotalAmount)}
          </h2>
          <p className="text-xs text-slate-500">
            Filter by order type, payment status, or date range; view, print, or settle unpaid bills
          </p>
        </div>
        <Link
          to="/billing"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Create Invoice
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="no-print grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, ID, customer, or table/room..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <select
            value={orderTypeFilter}
            onChange={(e) => setOrderTypeFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="Filter by order type"
          >
            <option value="All">All Order Types</option>
            <option value="Restaurant">Restaurant</option>
            <option value="Café">Café</option>
            <option value="Hotel">Hotel</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="Filter by payment status"
          >
            <option value="All">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="Start date"
          />
        </div>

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
              className="rounded-lg border border-slate-300 px-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              title="Clear filters"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredInvoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No matching invoices found"
              description="Try clearing your search query or adjusting the order type, status, and date filters."
              action={
                hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Reset Filters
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
                  <th className="px-4 py-3">Invoice ID</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Order Type</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        {inv.invoiceNumber}
                      </Link>
                      <p className="text-[11px] text-slate-400">{inv.id}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{inv.customerName}</p>
                      <p className="text-xs text-slate-500">{inv.customerPhone || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDateTime(inv.invoiceDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-semibold text-slate-800">
                        {inv.orderType || 'Restaurant'}
                      </p>
                      <p className="text-[11px] text-slate-500">{inv.sourceLabel || 'Counter'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {inv.paymentMethod}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={inv.paymentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/invoices/${inv.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          title="Open Invoice Details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleQuickPrint(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          title="Print Invoice"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print
                        </button>
                        {inv.paymentStatus !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => handleOpenPayModal(inv)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Printable Invoice View Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] print:static print:bg-white print:p-0">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-2xl print:max-h-none print:max-w-none print:shadow-none">
            <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Invoice Preview · {viewingInvoice.invoiceNumber}
                </h3>
                <Link
                  to={`/transactions?invoice=${encodeURIComponent(viewingInvoice.invoiceNumber)}`}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  View Transactions →
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setViewingInvoiceId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close invoice preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-2 sm:p-4 print:p-0">
              <PrintableInvoice
                invoice={viewingInvoice}
                businessInfo={state.businessInfo}
                transactions={state.transactions}
                showBackToBilling
              />
            </div>
          </div>
        </div>
      )}

      {/* Settle / Retry Payment Modal */}
      <Modal
        isOpen={Boolean(payingInvoice)}
        onClose={() => setPayingInvoiceId(null)}
        title={`Settle Payment · ${payingInvoice?.invoiceNumber || ''}`}
        subtitle={`Customer: ${payingInvoice?.customerName || ''}`}
        maxWidth="max-w-lg"
      >
        {payingInvoice && (
          <PaymentMethodPanel
            payableAmount={payingInvoice.grandTotal}
            selectedMethod={paymentMethod}
            onSelectMethod={setPaymentMethod}
            simulatedOutcome={simulatedOutcome}
            onChangeSimulatedOutcome={setSimulatedOutcome}
            onSubmitPayment={handleSettle}
            isPaid={payingInvoice.paymentStatus === 'Paid'}
            submitLabel="Confirm Payment"
          />
        )}
      </Modal>
    </div>
  );
}
