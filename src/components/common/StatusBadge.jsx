import React from 'react';

const STATUS_STYLES = {
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'In Stock': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Available: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Vacant Clean': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Billed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'Stock Added': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Return: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',

  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Low Stock': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Occupied: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Open: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  'Checked In': 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Adjustment: 'bg-slate-100 text-slate-700 ring-slate-500/20',

  Failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'Out of Stock': 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'Stock Reduced': 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'Sale Deduction': 'bg-slate-100 text-slate-700 ring-slate-500/20',
  archived: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export function StatusBadge({ status, label }) {
  const style =
    STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {label || status}
    </span>
  );
}
