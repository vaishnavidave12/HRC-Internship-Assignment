import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  ClipboardList,
  CreditCard,
  IndianRupee,
  Package,
  Receipt,
  UtensilsCrossed,
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { getStockStatus, roundCurrency } from '../utils/calculations';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function DashboardPage() {
  const { state } = useHRC();

  const paidTransactions = state.transactions.filter((t) => t.status === 'Paid');
  const totalCollectedRevenue = roundCurrency(
    paidTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
  const openOrders = state.orders.filter((o) => o.status === 'Open');
  const pendingInvoices = state.invoices.filter((i) => i.paymentStatus !== 'Paid');

  const activeProducts = state.products.filter((p) => p.status !== 'archived');
  const lowOrOutProducts = activeProducts.filter(
    (p) => getStockStatus(p.quantity, p.minStockLevel) !== 'In Stock'
  );

  const occupiedRooms = state.rooms.filter((r) => r.status === 'Checked In').length;
  const occupiedTables = state.tables.filter((t) => t.status === 'Occupied').length;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Collected Revenue"
          value={formatCurrency(totalCollectedRevenue)}
          subtitle={`${paidTransactions.length} paid transactions`}
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          title="Open Orders"
          value={openOrders.length}
          subtitle={`${occupiedTables} tables · ${occupiedRooms} rooms active`}
          icon={ClipboardList}
          tone="indigo"
        />
        <StatCard
          title="Unsettled Invoices"
          value={pendingInvoices.length}
          subtitle="Pending or failed payment"
          icon={CreditCard}
          tone="amber"
        />
        <StatCard
          title="Inventory Alerts"
          value={lowOrOutProducts.length}
          subtitle={`${activeProducts.length} active catalog items`}
          icon={AlertTriangle}
          tone={lowOrOutProducts.length > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          to="/billing"
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">New Bill / Invoice</p>
              <p className="text-xs text-slate-500">Pull open order or create walk-in bill</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </Link>

        <Link
          to="/inventory"
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Manage Inventory</p>
              <p className="text-xs text-slate-500">Restock low items &amp; track movements</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </Link>

        <Link
          to="/reports"
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Sales &amp; Revenue Analytics</p>
              <p className="text-xs text-slate-500">Daily, monthly &amp; product performance</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
        </Link>
      </div>

      {/* Open Orders + Recent Invoices */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Open Orders Ready for Billing</h2>
              <p className="text-xs text-slate-500">Active restaurant tables, café &amp; hotel folios</p>
            </div>
            <Link to="/operations" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
              View all
            </Link>
          </div>
          {openOrders.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">All orders have been billed.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {openOrders.slice(0, 5).map((ord) => {
                const customer = state.customers.find((c) => c.id === ord.customerId);
                const estTotal = ord.items.reduce(
                  (s, i) => s + Number(i.quantity) * Number(i.unitPrice),
                  0
                );
                return (
                  <div key={ord.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-900">{ord.orderNumber}</span>
                        <StatusBadge status={ord.status} />
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {ord.sourceLabel} · {customer?.name || 'Guest'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(estTotal)}
                      </span>
                      <Link
                        to={`/billing?orderId=${ord.id}`}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        Bill Now
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Invoices</h2>
              <p className="text-xs text-slate-500">Latest generated customer bills</p>
            </div>
            <Link to="/invoices" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
              Invoice history
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {state.invoices.slice(0, 5).map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">{inv.invoiceNumber}</span>
                    <StatusBadge status={inv.paymentStatus} />
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {inv.customerName} · {formatDateTime(inv.invoiceDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(inv.grandTotal)}
                  </p>
                  <p className="text-[11px] text-slate-500">{inv.paymentMethod}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Rooms & Tables Status Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BedDouble className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">Property &amp; Floor Status</h2>
          </div>
          <Link to="/operations" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
            Manage Orders
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {state.rooms.map((room) => (
            <div key={room.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">{room.label}</span>
                <StatusBadge status={room.status} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {room.floor} · {formatCurrency(room.ratePerNight)}/night
              </p>
            </div>
          ))}
          {state.tables.slice(0, 1).map((tbl) => (
            <div key={tbl.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">{tbl.label}</span>
                <StatusBadge status={tbl.status} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {tbl.area} · Seats {tbl.capacity}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
