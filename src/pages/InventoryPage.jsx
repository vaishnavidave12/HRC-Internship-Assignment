import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  Boxes,
  Edit3,
  IndianRupee,
  Package,
  PackageX,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { ProductFormModal } from '../components/inventory/ProductFormModal';
import { StockAdjustmentModal } from '../components/inventory/StockAdjustmentModal';
import { useHRC } from '../context/HRCContext';
import { isProductReferenced } from '../services/inventoryService';
import { getStockStatus, roundCurrency } from '../utils/calculations';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function InventoryPage() {
  const {
    state,
    addProduct,
    updateProduct,
    adjustStock,
    deleteOrArchiveProduct,
    restoreProduct,
  } = useHRC();

  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'movements'
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All'); // All | In Stock | Low Stock | Out of Stock | Archived

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [adjustingProduct, setAdjustingProduct] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status !== 'archived'),
    [state.products]
  );

  // Dashboard Summary Metrics (strictly from active catalog)
  const summary = useMemo(() => {
    let totalQuantity = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalCostValue = 0;

    for (const p of activeProducts) {
      const qty = Number(p.quantity) || 0;
      const cost = Number(p.purchasePrice) || 0;
      totalQuantity += qty;
      totalCostValue = roundCurrency(totalCostValue + qty * cost);

      const st = getStockStatus(qty, p.minStockLevel);
      if (st === 'Low Stock') lowStockCount += 1;
      if (st === 'Out of Stock') outOfStockCount += 1;
    }

    return {
      totalProducts: activeProducts.length,
      totalQuantity,
      lowStockCount,
      outOfStockCount,
      totalCostValue,
    };
  }, [activeProducts]);

  const categories = useMemo(
    () => Array.from(new Set(state.products.map((p) => p.category).filter(Boolean))),
    [state.products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (stockFilter === 'Archived') {
        if (p.status !== 'archived') return false;
      } else {
        if (p.status === 'archived') return false;
        const status = getStockStatus(p.quantity, p.minStockLevel);
        if (stockFilter !== 'All' && status !== stockFilter) return false;
      }

      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;

      if (q) {
        const hit =
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.supplier || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [state.products, search, categoryFilter, stockFilter]);

  const handleSaveForm = (form) => {
    if (editingProduct) {
      updateProduct(editingProduct.id, form);
    } else {
      addProduct(form);
    }
  };

  const confirmReferenced = confirmTarget ? isProductReferenced(state, confirmTarget.id) : false;

  const hasFilters = search || categoryFilter !== 'All' || stockFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setStockFilter('All');
  };

  return (
    <div className="space-y-6">
      {/* 5 Inventory Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Products"
          value={summary.totalProducts}
          subtitle="Active catalog SKUs"
          icon={Package}
          tone="indigo"
        />
        <StatCard
          title="Total Stock Qty"
          value={summary.totalQuantity}
          subtitle="Units across inventory"
          icon={Boxes}
          tone="slate"
        />
        <StatCard
          title="Low Stock Products"
          value={summary.lowStockCount}
          subtitle="At or below min level"
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          title="Out of Stock"
          value={summary.outOfStockCount}
          subtitle="Requires restocking"
          icon={PackageX}
          tone="rose"
        />
        <StatCard
          title="Inventory Value"
          value={formatCurrency(summary.totalCostValue)}
          subtitle="Based on purchase cost"
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      {/* Tab Header & Add Stock CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'catalog'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Stock Overview ({state.products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('movements')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'movements'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Stock Movements ({state.stockMovements.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Stock Item
        </button>
      </div>

      {activeTab === 'catalog' ? (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name, SKU, ID, or supplier..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                aria-label="Filter by stock status"
              >
                <option value="All">All Stock Statuses</option>
                <option value="In Stock">In Stock</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
                <option value="Archived">Archived Items</option>
              </select>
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

          {/* Stock Overview Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredProducts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Package}
                  title="No products match your filters"
                  description="Try resetting your search or adding a new product to inventory."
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
                      <th className="px-4 py-3">Product / ID</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3 text-right">Available Qty</th>
                      <th className="px-4 py-3 text-right">Min Level</th>
                      <th className="px-4 py-3 text-right">Unit Price</th>
                      <th className="px-4 py-3">Stock Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((p) => {
                      const status =
                        p.status === 'archived'
                          ? 'archived'
                          : getStockStatus(p.quantity, p.minStockLevel);
                      const rowHighlight =
                        status === 'Out of Stock'
                          ? 'bg-rose-50/45 hover:bg-rose-50/75'
                          : status === 'Low Stock'
                            ? 'bg-amber-50/45 hover:bg-amber-50/75'
                            : 'hover:bg-slate-50/70';

                      return (
                        <tr key={p.id} className={rowHighlight}>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {p.id} · {p.supplier || 'General'}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">{p.category}</td>
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-700">{p.sku}</td>
                          <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                            {p.quantity}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-slate-500">
                            {p.minStockLevel}
                          </td>
                          <td className="px-4 py-3.5 text-right font-medium tabular-nums text-slate-900">
                            {formatCurrency(p.sellingPrice)}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge
                              status={status}
                              label={status === 'archived' ? 'Archived' : status}
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1">
                              {p.status === 'archived' ? (
                                <button
                                  type="button"
                                  onClick={() => restoreProduct(p.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Restore
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setAdjustingProduct(p)}
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                                    title="Adjust Stock / Movement"
                                  >
                                    <ArrowUpDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProduct(p);
                                      setFormOpen(true);
                                    }}
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                                    title="Edit Product"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmTarget(p)}
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                    title="Archive / Delete Product"
                                  >
                                    {isProductReferenced(state, p.id) ? (
                                      <Archive className="h-3.5 w-3.5" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Stock Movements History Table */
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Stock Movement Audit Log</h3>
            <p className="text-xs text-slate-500">
              Tracks stock additions, reductions, adjustments, returns, and sales deductions
            </p>
          </div>
          {state.stockMovements.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowUpDown}
                title="No stock movements recorded yet"
                description="Additions, adjustments, and billed sales will appear here automatically."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Product / SKU</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Change</th>
                    <th className="px-4 py-3 text-right">Stock Level</th>
                    <th className="px-4 py-3">Reference / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.stockMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDateTime(mov.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{mov.productName}</p>
                        <p className="font-mono text-[11px] text-slate-400">{mov.sku}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={mov.type} />
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          mov.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {mov.quantityChange >= 0 ? `+${mov.quantityChange}` : mov.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600">
                        {mov.previousQty} → <span className="font-semibold text-slate-900">{mov.newQty}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <span className="font-mono text-[11px] text-slate-500">{mov.referenceId}</span>
                        {mov.note && <p className="text-slate-600">{mov.note}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      <ProductFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingProduct(null);
        }}
        editingProduct={editingProduct}
        existingProducts={state.products}
        onSave={handleSaveForm}
      />

      {/* Quick Stock Adjustment Modal */}
      <StockAdjustmentModal
        isOpen={Boolean(adjustingProduct)}
        onClose={() => setAdjustingProduct(null)}
        product={adjustingProduct}
        onConfirm={adjustStock}
      />

      {/* Safe Delete / Archive Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => confirmTarget && deleteOrArchiveProduct(confirmTarget.id)}
        title={
          confirmReferenced
            ? `Archive "${confirmTarget?.name}"?`
            : `Delete "${confirmTarget?.name}"?`
        }
        message={
          confirmReferenced
            ? 'This product is referenced by historical invoices or orders. To preserve financial audit records, it will be safely archived (and can be restored anytime) instead of permanently deleted.'
            : 'This product has no historical invoice or order references and will be permanently removed from inventory.'
        }
        confirmLabel={confirmReferenced ? 'Archive Product' : 'Delete Permanently'}
        variant={confirmReferenced ? 'warning' : 'danger'}
      />
    </div>
  );
}
