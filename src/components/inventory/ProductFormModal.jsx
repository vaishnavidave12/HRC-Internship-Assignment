import { useState } from 'react';
import { validateProductForm } from '../../utils/validators';
import { Modal } from '../common/Modal';

const DEFAULT_CATEGORIES = [
  'Beverages & Café',
  'Bakery & Desserts',
  'Main Course',
  'Hotel & Room Service',
  'Pantry & Supplies',
  'Housekeeping & Hygiene',
];

const DEFAULT_UNITS = ['kg', 'L', 'pcs', 'pkt', 'bottle', 'cup', 'plate', 'slice', 'kit', 'night'];

function buildInitialForm(editingProduct) {
  if (editingProduct) {
    return {
      name: editingProduct.name || '',
      sku: editingProduct.sku || '',
      category: editingProduct.category || 'Pantry & Supplies',
      unit: editingProduct.unit || 'pcs',
      description: editingProduct.description || '',
      purchasePrice:
        editingProduct.purchasePrice !== undefined ? String(editingProduct.purchasePrice) : '',
      sellingPrice:
        editingProduct.sellingPrice !== undefined ? String(editingProduct.sellingPrice) : '',
      quantity: String(editingProduct.quantity ?? 0),
      minStockLevel: String(editingProduct.minStockLevel ?? 0),
      supplier: editingProduct.supplier || '',
      trackStock: editingProduct.trackStock !== false,
    };
  }
  return {
    name: '',
    sku: `HRC-${Math.floor(100 + Math.random() * 900)}`,
    category: 'Pantry & Supplies',
    unit: 'kg',
    description: '',
    purchasePrice: '',
    sellingPrice: '0',
    quantity: '0',
    minStockLevel: '5',
    supplier: '',
    trackStock: true,
  };
}

export function ProductFormBody({ editingProduct, existingProducts, onSave, onClose }) {
  const [form, setForm] = useState(() => buildInitialForm(editingProduct));
  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const check = validateProductForm(form, existingProducts, editingProduct?.id || null);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    onSave(form);
    onClose();
  };

  const categories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...existingProducts.map((p) => p.category).filter(Boolean)])
  );

  const units = Array.from(
    new Set([...DEFAULT_UNITS, ...existingProducts.map((p) => p.unit).filter(Boolean)])
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Product Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="e.g., Basmati Rice / Cold Brew"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Product SKU <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.sku}
            onChange={(e) => handleChange('sku', e.target.value.toUpperCase())}
            placeholder="e.g., PAN-RIC-501"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none"
          />
          {errors.sku && <p className="mt-1 text-xs text-rose-600">{errors.sku}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Category <span className="text-rose-500">*</span>
          </label>
          <select
            value={form.category}
            onChange={(e) => handleChange('category', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Unit <span className="text-rose-500">*</span>
          </label>
          <select
            value={form.unit}
            onChange={(e) => handleChange('unit', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          {errors.unit && <p className="mt-1 text-xs text-rose-600">{errors.unit}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Purchase Price (Cost ₹)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.purchasePrice}
            onChange={(e) => handleChange('purchasePrice', e.target.value)}
            placeholder="0.00"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
          />
          {errors.purchasePrice && (
            <p className="mt-1 text-xs text-rose-600">{errors.purchasePrice}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Selling Price (₹) <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.sellingPrice}
            onChange={(e) => handleChange('sellingPrice', e.target.value)}
            placeholder="0.00 (0 for internal supplies)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
          />
          {errors.sellingPrice && (
            <p className="mt-1 text-xs text-rose-600">{errors.sellingPrice}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Available Quantity <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={form.quantity}
            onChange={(e) => handleChange('quantity', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
          />
          {errors.quantity && <p className="mt-1 text-xs text-rose-600">{errors.quantity}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Minimum Stock Level <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            step="1"
            value={form.minStockLevel}
            onChange={(e) => handleChange('minStockLevel', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
          />
          {errors.minStockLevel && (
            <p className="mt-1 text-xs text-rose-600">{errors.minStockLevel}</p>
          )}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Supplier</label>
        <input
          type="text"
          value={form.supplier}
          onChange={(e) => handleChange('supplier', e.target.value)}
          placeholder="e.g., Metro Wholesale Foods / Blue Tokai Roasters"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => handleChange('description', e.target.value)}
          placeholder="Short product description, storage info, or preparation notes..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
        <input
          type="checkbox"
          checked={form.trackStock}
          onChange={(e) => handleChange('trackStock', e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
        />
        <span>
          Deduct available quantity automatically when billed (uncheck for room-night services)
        </span>
      </label>

      <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          {editingProduct ? 'Save Changes' : 'Add Product'}
        </button>
      </div>
    </form>
  );
}

export function ProductFormModal({
  isOpen,
  onClose,
  editingProduct,
  existingProducts,
  onSave,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingProduct ? `Edit Stock · ${editingProduct.name}` : 'Add New Stock Item'}
      subtitle={
        editingProduct
          ? `Product ID: ${editingProduct.id} · SKU must stay unique`
          : 'Create a new inventory product with SKU, pricing, and minimum stock alert threshold'
      }
    >
      {isOpen && (
        <ProductFormBody
          key={editingProduct?.id || 'new'}
          editingProduct={editingProduct}
          existingProducts={existingProducts}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
