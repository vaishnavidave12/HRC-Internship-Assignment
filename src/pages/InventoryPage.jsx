import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Boxes,
  ChevronLeft,
  ChevronRight,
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
import { ProductFormBody, ProductFormModal } from '../components/inventory/ProductFormModal';
import { StockAdjustmentModal } from '../components/inventory/StockAdjustmentModal';
import { useHRC } from '../context/HRCContext';
import { isProductReferenced } from '../services/inventoryService';
import { getStockStatus, roundCurrency } from '../utils/calculations';
import { formatCurrency, formatDateTime } from '../utils/formatters';

const PAGE_SIZE = 10;

export function InventoryPage({ initialMode = 'catalog' }) {
  const {
    state,
    addProduct,
    updateProduct,
    adjustStock,
    deleteOrArchiveProduct,
    restoreProduct,
  } = useHRC();

  const navigate = useNavigate();
  const { id: routeProductId } = useParams();

  const [activeTab, setActiveTab] = useState(() =>
    initialMode === 'alerts' ? 'alerts' : initialMode === 'movements' ? 'movements' : 'catalog'
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All'); // All | In Stock | Low Stock | Out of Stock | Archived
  const [sortBy, setSortBy] = useState('name'); // name | category | quantity | purchasePrice | sellingPrice | updatedAt
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [adjustingProduct, setAdjustingProduct] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const routeEditingProduct = useMemo(() => {
    if (initialMode !== 'edit' || !routeProductId) return null;
    return state.products.find((p) => p.id === routeProductId) || null;
  }, [initialMode, routeProductId, state.products]);

  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status !== 'archived'),
    [state.products]
  );

  // Separate Low Stock & Out of Stock alerts (computed dynamically from active catalog)
  const lowStockItems = useMemo(
    () =>
      activeProducts.filter((p) => getStockStatus(p.quantity, p.minStockLevel) === 'Low Stock'),
    [activeProducts]
  );

  const outOfStockItems = useMemo(
    () =>
      activeProducts.filter((p) => getStockStatus(p.quantity, p.minStockLevel) === 'Out of Stock'),
    [activeProducts]
  );

  // Dashboard Summary Metrics (strictly from active catalog)
  const summary = useMemo(() => {
    let totalQuantity = 0;
    let totalCostValue = 0;

    for (const p of activeProducts) {
      const qty = Number(p.quantity) || 0;
      const cost = Number(p.purchasePrice) || 0;
      totalQuantity += qty;
      totalCostValue = roundCurrency(totalCostValue + qty * cost);
    }

    return {
      totalProducts: activeProducts.length,
      totalQuantity,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      totalCostValue,
    };
  }, [activeProducts, lowStockItems.length, outOfStockItems.length]);

  const categories = useMemo(
    () => Array.from(new Set(state.products.map((p) => p.category).filter(Boolean))),
    [state.products]
  );

  const filteredAndSortedProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = state.products.filter((p) => {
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
          (p.unit || '').toLowerCase().includes(q) ||
          (p.supplier || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'quantity' || sortBy === 'purchasePrice' || sortBy === 'sellingPrice') {
        cmp = (Number(a[sortBy]) || 0) - (Number(b[sortBy]) || 0);
      } else if (sortBy === 'updatedAt') {
        cmp = new Date(a.updatedAt || 0).getTime() - new Date(b.updatedAt || 0).getTime();
      } else {
        cmp = String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [state.products, search, categoryFilter, stockFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    return filteredAndSortedProducts.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredAndSortedProducts, currentPage]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
    setPage(1);
  };

  const handleSaveForm = (form) => {
    if (editingProduct) {
      updateProduct(editingProduct.id, form);
    } else if (initialMode === 'edit' && routeEditingProduct) {
      updateProduct(routeEditingProduct.id, form);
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
    setPage(1);
  };

  // Dedicated Add / Edit page view when accessed via /inventory/add or /inventory/edit/:id
  if (initialMode === 'add' || initialMode === 'edit') {
    const isEdit = initialMode === 'edit';
    if (isEdit && !routeEditingProduct) {
      return (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <EmptyState
            icon={Package}
            title="Product not found"
            description="The product you tried to edit could not be found in inventory."
            action={
              <Link
                to="/inventory"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Back to Inventory
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? `Edit Stock · ${routeEditingProduct.name}` : 'Add New Stock / Product'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? `Product ID: ${routeEditingProduct.id} · Update quantity, prices, or minimum stock threshold`
                : 'Add raw ingredients, pantry supplies, or sellable items to HRC inventory'}
            </p>
          </div>
          <Link
            to="/inventory"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            ← Back to Inventory
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <ProductFormBody
            key={routeEditingProduct?.id || 'add-route'}
            editingProduct={routeEditingProduct}
            existingProducts={state.products}
            onSave={handleSaveForm}
            onClose={() => navigate('/inventory')}
          />
        </div>
      </div>
    );
  }

  const totalAlertsCount = lowStockItems.length + outOfStockItems.length;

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
          title="Low Stock Items"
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

      {/* Live Low-Stock & Out-of-Stock Alert Banner */}
      {totalAlertsCount > 0 && activeTab !== 'alerts' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Stock Attention Needed:</strong> {outOfStockItems.length} out-of-stock item(s)
              and {lowStockItems.length} low-stock item(s) require replenishment.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            View Stock Alerts ({totalAlertsCount})
          </button>
        </div>
      )}

      {/* Tab Header & Add Stock CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1">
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
            onClick={() => setActiveTab('alerts')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'alerts'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Low Stock Alerts ({totalAlertsCount})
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

        <div className="flex items-center gap-2">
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
      </div>

      {activeTab === 'catalog' && (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by product name, SKU, ID, unit, or supplier..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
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
                onChange={(e) => {
                  setStockFilter(e.target.value);
                  setPage(1);
                }}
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
            {filteredAndSortedProducts.length === 0 ? (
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
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Product ID</th>
                        <SortHeader
                          label="Product Name"
                          column="name"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Category"
                          column="category"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-4 py-3">Unit</th>
                        <SortHeader
                          label="Available Qty"
                          column="quantity"
                          align="right"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Purchase Price"
                          column="purchasePrice"
                          align="right"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <SortHeader
                          label="Selling Price"
                          column="sellingPrice"
                          align="right"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-4 py-3 text-right">Min Level</th>
                        <th className="px-4 py-3">Stock Status</th>
                        <SortHeader
                          label="Last Updated"
                          column="updatedAt"
                          sortBy={sortBy}
                          sortDir={sortDir}
                          onSort={handleSort}
                        />
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedProducts.map((p) => {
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
                              <p className="font-mono text-xs font-semibold text-slate-700">
                                {p.id}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">{p.sku}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-slate-900">{p.name}</p>
                              <p className="text-[11px] text-slate-400">
                                {p.supplier || 'General Supplier'}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-600">{p.category}</td>
                            <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                              {p.unit || 'pcs'}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                              {p.quantity}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                              {formatCurrency(p.purchasePrice)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium tabular-nums text-slate-900">
                              {Number(p.sellingPrice) > 0
                                ? formatCurrency(p.sellingPrice)
                                : <span className="text-xs text-slate-400">Internal</span>}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-slate-500">
                              {p.minStockLevel}
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusBadge
                                status={status}
                                label={status === 'archived' ? 'Archived' : status}
                              />
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-500">
                              {formatDateTime(p.updatedAt)}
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

                {/* Pagination Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                  <span>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(currentPage * PAGE_SIZE, filteredAndSortedProducts.length)} of{' '}
                    {filteredAndSortedProducts.length} items
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <span className="px-2 font-medium text-slate-700">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Out of Stock Products */}
          <section className="rounded-xl border border-rose-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2">
                <PackageX className="h-5 w-5 text-rose-600" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Out of Stock Products ({outOfStockItems.length})
                  </h3>
                  <p className="text-xs text-slate-500">Items with 0 available quantity</p>
                </div>
              </div>
              <StatusBadge status="Out of Stock" />
            </div>

            {outOfStockItems.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No out-of-stock products"
                description="All active inventory items currently have stock available."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {outOfStockItems.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        {p.category} · Min level: {p.minStockLevel} {p.unit || 'pcs'} ·{' '}
                        {p.supplier || 'General'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdjustingProduct(p)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                      >
                        Restock Now
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Low Stock Products */}
          <section className="rounded-xl border border-amber-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between border-b border-amber-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Low Stock Products ({lowStockItems.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Products at or below their configured minimum stock level
                  </p>
                </div>
              </div>
              <StatusBadge status="Low Stock" />
            </div>

            {lowStockItems.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No low-stock alerts"
                description="All stocked products are safely above their minimum threshold."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStockItems.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        Available:{' '}
                        <span className="font-semibold text-amber-700">
                          {p.quantity} {p.unit || 'pcs'}
                        </span>{' '}
                        / Min: {p.minStockLevel} {p.unit || 'pcs'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAdjustingProduct(p)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                      >
                        Restock
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(p);
                          setFormOpen(true);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'movements' && (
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

function SortHeader({ label, column, sortBy, sortDir, onSort, align = 'left' }) {
  const active = sortBy === column;
  return (
    <th className={`px-4 py-3 ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider hover:text-slate-900 ${
          active ? 'text-indigo-600' : 'text-slate-500'
        }`}
      >
        <span>{label}</span>
        {active &&
          (sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          ))}
      </button>
    </th>
  );
}
