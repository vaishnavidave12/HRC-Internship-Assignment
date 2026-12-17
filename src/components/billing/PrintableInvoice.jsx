import { ArrowLeft, Download, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calculateItemTotal } from '../../utils/calculations';
import { exportToCsv } from '../../utils/csvExport';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';

export function PrintableInvoice({
  invoice,
  businessInfo,
  transactions = [],
  onPrint,
  showBackToBilling = false,
}) {
  if (!invoice) return null;

  const relatedTxns = transactions.filter((t) => t.invoiceId === invoice.id);

  const handleDownloadCsv = () => {
    exportToCsv(
      `${invoice.invoiceNumber}-invoice`,
      [
        'Invoice #',
        'Invoice Date',
        'Customer Name',
        'Customer Contact',
        'Order Type',
        'Room / Table',
        'Item',
        'Qty',
        'Unit Price',
        'Line Total',
        'Subtotal',
        'Discount',
        'GST / Tax',
        'Grand Total',
        'Payment Method',
        'Payment Status',
      ],
      invoice.items.map((item) => [
        invoice.invoiceNumber,
        formatDate(invoice.invoiceDate),
        invoice.customerName,
        invoice.customerPhone || '—',
        invoice.orderType || 'Restaurant',
        invoice.sourceLabel || 'Counter',
        item.name,
        item.quantity,
        item.unitPrice,
        calculateItemTotal(item.quantity, item.unitPrice),
        invoice.subtotal,
        invoice.discountAmount,
        invoice.taxAmount,
        invoice.grandTotal,
        invoice.paymentMethod,
        invoice.paymentStatus,
      ])
    );
  };

  return (
    <div className="print-sheet rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      {/* Action Bar (hidden when printing) */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-semibold text-slate-900">Tax Invoice Preview</span>
          <StatusBadge status={invoice.paymentStatus} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showBackToBilling && (
            <Link
              to="/billing"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Billing
            </Link>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download Invoice
          </button>
          <button
            type="button"
            onClick={onPrint || (() => window.print())}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            Print Invoice
          </button>
        </div>
      </div>

      {/* Business Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{businessInfo?.name}</h2>
          <p className="text-xs font-medium text-indigo-600">{businessInfo?.tagline}</p>
          <p className="mt-2 text-xs text-slate-600">{businessInfo?.address}</p>
          <p className="text-xs text-slate-600">
            Phone: {businessInfo?.phone} · Email: {businessInfo?.email}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-700">
            GSTIN: {businessInfo?.gstin}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Official Invoice
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900">{invoice.invoiceNumber}</p>
          <p className="mt-1 text-xs text-slate-600">
            Invoice Date: <span className="font-medium text-slate-900">{formatDate(invoice.invoiceDate)}</span>
          </p>
          <p className="text-xs text-slate-600">
            Payment Method:{' '}
            <span className="font-medium text-slate-900">{invoice.paymentMethod}</span>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Status: <span className="font-semibold text-slate-900">{invoice.paymentStatus}</span>
          </p>
        </div>
      </div>

      {/* Customer & Unit Details */}
      <div className="grid grid-cols-1 gap-4 border-b border-slate-200 py-5 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Billed To
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{invoice.customerName}</p>
          <p className="text-xs text-slate-600">Contact: {invoice.customerPhone || '—'}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Order Type &amp; Service Unit
          </p>
          <p className="mt-1 text-sm font-medium text-slate-900">
            {invoice.orderType || 'Restaurant'} · {invoice.sourceLabel || 'Counter'}
          </p>
          <p className="text-xs text-slate-500">
            Invoice ID: {invoice.id}
            {invoice.orderId ? ` · Order: ${invoice.orderId}` : ''}
          </p>
        </div>
      </div>

      {/* Items Table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pr-4">#</th>
              <th className="py-2.5 pr-4">Product / Service</th>
              <th className="py-2.5 px-3 text-right">Qty</th>
              <th className="py-2.5 px-3 text-right">Unit Price</th>
              <th className="py-2.5 pl-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items.map((item, idx) => (
              <tr key={`${item.productId || item.name}-${idx}`}>
                <td className="py-3 pr-4 text-xs text-slate-500">{idx + 1}</td>
                <td className="py-3 pr-4 font-medium text-slate-900">{item.name}</td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                  {item.quantity}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                  {formatCurrency(item.unitPrice)}
                </td>
                <td className="py-3 pl-3 text-right font-medium tabular-nums text-slate-900">
                  {formatCurrency(calculateItemTotal(item.quantity, item.unitPrice))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals Summary */}
      <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
        <div className="w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(invoice.subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>
              Discount{' '}
              {invoice.discountValue > 0
                ? invoice.discountType === 'percent'
                  ? `(${invoice.discountValue}%)`
                  : '(Fixed)'
                : ''}
            </span>
            <span className="tabular-nums font-medium text-rose-600">
              -{formatCurrency(invoice.discountAmount)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Tax ({invoice.taxRate}%)</span>
            <span className="tabular-nums font-medium text-slate-900">
              {formatCurrency(invoice.taxAmount)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Associated Transactions */}
      {relatedTxns.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Payment Transaction Log
          </p>
          <div className="space-y-1.5">
            {relatedTxns.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-800">
                  {t.id} · {t.paymentMethod} ({t.referenceCode})
                </span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCurrency(t.amount)}
                  </span>
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-8 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
        Thank you for choosing {businessInfo?.name}. Computer-generated invoice.
      </p>
    </div>
  );
}
