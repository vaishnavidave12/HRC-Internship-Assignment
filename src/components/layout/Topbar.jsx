import { useState } from 'react';
import { Menu, RotateCcw } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useHRC } from '../../context/HRCContext';
import { ConfirmDialog } from '../common/ConfirmDialog';

const ROUTE_TITLES = {
  '/': { title: 'Executive Overview', subtitle: 'Live operational snapshot across hotel, dining & café' },
  '/operations': { title: 'Tables, Rooms & Orders', subtitle: 'Manage active orders ready for billing' },
  '/billing': { title: 'Billing & Checkout', subtitle: 'Billing overview, invoice creation, GST/discounts & simulated payments' },
  '/billing/create': { title: 'Create Invoice', subtitle: 'Compose itemized HRC bills and process simulated payments' },
  '/invoices': { title: 'Invoice History', subtitle: 'Search, filter by order type/status, print or settle invoices' },
  '/transactions': { title: 'Transaction History', subtitle: 'Payment audit ledger separated from invoice records' },
  '/inventory': { title: 'Inventory Dashboard', subtitle: 'Monitor stock levels, units, pricing, and movement logs' },
  '/inventory/add': { title: 'Add Stock / Product', subtitle: 'Register new pantry supplies or sellable items in inventory' },
  '/inventory/alerts': { title: 'Low Stock & Out of Stock Alerts', subtitle: 'Items requiring immediate procurement or replenishment' },
  '/reports': { title: 'Sales & Revenue Reports', subtitle: 'Data-driven analytics, Recharts visualizations & CSV exports' },
  '/reports/analytics': { title: 'Revenue Analytics', subtitle: 'Data-driven analytics, Recharts visualizations & CSV exports' },
};

function resolveRouteMeta(pathname) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.startsWith('/invoices/')) {
    return { title: 'Invoice Details', subtitle: 'Printable GST invoice view and payment settlement' };
  }
  if (pathname.startsWith('/inventory/edit/')) {
    return { title: 'Edit Stock Item', subtitle: 'Update product details, stock quantity, and pricing' };
  }
  return {
    title: 'HRC Management Portal',
    subtitle: 'Hotel, Restaurant & Café Operations',
  };
}

export function Topbar({ onOpenSidebar }) {
  const { pathname } = useLocation();
  const { resetAllDemoData } = useHRC();
  const [confirmReset, setConfirmReset] = useState(false);

  const meta = resolveRouteMeta(pathname);

  return (
    <>
      <header className="no-print flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
              {meta.title}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">{meta.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            title="Restore initial seed records"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Demo Data</span>
          </button>
        </div>
      </header>

      <ConfirmDialog
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetAllDemoData}
        title="Reset Portal Data?"
        message="This will clear any invoices, payments, orders, and inventory edits stored in localStorage and restore the initial HRC seed dataset."
        confirmLabel="Reset Data"
        variant="warning"
      />
    </>
  );
}
