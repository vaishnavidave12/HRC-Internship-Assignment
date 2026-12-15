import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Plus, Receipt, Utensils } from 'lucide-react';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function OperationsPage() {
  const { state, createOpenOrder, notify } = useHRC();
  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState(state.customers[0]?.id || '');
  const [sourceType, setSourceType] = useState('Table');
  const [sourceId, setSourceId] = useState(state.tables[0]?.id || '');
  const [selectedProductId, setSelectedProductId] = useState(
    state.products.find((p) => p.status === 'active' && p.quantity > 0)?.id || ''
  );
  const [qty, setQty] = useState(1);
  const [draftItems, setDraftItems] = useState([]);

  const activeProducts = state.products.filter((p) => p.status === 'active');

  const handleAddDraftItem = () => {
    const prod = activeProducts.find((p) => p.id === selectedProductId);
    if (!prod) return;
    const nQty = Math.max(1, parseInt(qty, 10) || 1);
    setDraftItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: i.quantity + nQty } : i
        );
      }
      return [
        ...prev,
        { productId: prod.id, name: prod.name, quantity: nQty, unitPrice: prod.sellingPrice },
      ];
    });
  };

  const handleCreateOrder = (e) => {
    e.preventDefault();
    if (!draftItems.length) {
      notify('error', 'Add at least one item to the order.');
      return;
    }
    const sourceLabel =
      sourceType === 'Room'
        ? state.rooms.find((r) => r.id === sourceId)?.label || 'Hotel Room'
        : sourceType === 'Cafe'
          ? 'Café Counter'
          : state.tables.find((t) => t.id === sourceId)?.label || 'Dining Table';

    const res = createOpenOrder({
      customerId,
      sourceType,
      sourceId: sourceType === 'Cafe' ? 'CAFE' : sourceId,
      sourceLabel,
      items: draftItems,
    });
    if (!res.error) {
      setDraftItems([]);
      setModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Active Orders &amp; Hospitality Units</h2>
          <p className="text-xs text-slate-500">
            Create or select an active table, café, or room order to send directly to Billing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Order
        </button>
      </div>

      {/* Tables and Rooms */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Utensils className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">Restaurant &amp; Café Tables</h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {state.tables.map((tbl) => (
              <div key={tbl.id} className="rounded-lg border border-slate-200 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">{tbl.label}</p>
                  <StatusBadge status={tbl.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {tbl.area} · Capacity {tbl.capacity}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <BedDouble className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">Hotel Rooms</h3>
          </div>
          <div className="space-y-3">
            {state.rooms.map((room) => {
              const guest = state.customers.find((c) => c.id === room.guestId);
              return (
                <div
                  key={room.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{room.label}</p>
                    <p className="text-xs text-slate-500">
                      {room.floor} · {guest ? `Guest: ${guest.name}` : 'No guest assigned'}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={room.status} />
                    <p className="mt-1 text-xs font-medium text-slate-700 tabular-nums">
                      {formatCurrency(room.ratePerNight)}/night
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Orders Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Orders Queue</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Order #</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Table / Room</th>
                <th className="px-5 py-3">Items</th>
                <th className="px-5 py-3">Estimated Subtotal</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.orders.map((ord) => {
                const customer = state.customers.find((c) => c.id === ord.customerId);
                const subtotal = ord.items.reduce(
                  (s, i) => s + Number(i.quantity) * Number(i.unitPrice),
                  0
                );
                return (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      <div>{ord.orderNumber}</div>
                      <div className="text-[11px] font-normal text-slate-500">
                        {formatDateTime(ord.createdAt)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{customer?.name || 'Guest'}</td>
                    <td className="px-5 py-3.5 text-slate-600">{ord.sourceLabel}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {ord.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(subtotal)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={ord.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {ord.status === 'Open' ? (
                        <Link
                          to={`/billing?orderId=${ord.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Proceed to Bill
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Completed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* New Order Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Order"
        subtitle="Open a table, room service, or café order for billing"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Customer</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Order Source</label>
              <select
                value={sourceType}
                onChange={(e) => {
                  const next = e.target.value;
                  setSourceType(next);
                  if (next === 'Table') setSourceId(state.tables[0]?.id || '');
                  if (next === 'Room') setSourceId(state.rooms[0]?.id || '');
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Table">Restaurant Table</option>
                <option value="Room">Hotel Room</option>
                <option value="Cafe">Café Counter</option>
              </select>
            </div>
          </div>

          {sourceType !== 'Cafe' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Select {sourceType}
              </label>
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {(sourceType === 'Table' ? state.tables : state.rooms).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">Add Order Items</p>
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.trackStock !== false && p.quantity <= 0}>
                    {p.name} ({formatCurrency(p.sellingPrice)})
                    {p.trackStock !== false ? ` — Stock: ${p.quantity}` : ''}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleAddDraftItem}
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Add
              </button>
            </div>

            {draftItems.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {draftItems.map((item) => (
                  <li key={item.productId} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium text-slate-800">
                      {item.name} × {item.quantity}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="tabular-nums text-slate-700">
                        {formatCurrency(item.quantity * item.unitPrice)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((i) => i.productId !== item.productId))
                        }
                        className="text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Save Open Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
