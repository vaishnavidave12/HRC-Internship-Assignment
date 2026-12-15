import { useState } from 'react';
import { Modal } from '../common/Modal';

const MOVEMENT_TYPES = ['Stock Added', 'Stock Reduced', 'Adjustment', 'Return'];

function StockAdjustmentForm({ product, onConfirm, onClose }) {
  const [type, setType] = useState('Stock Added');
  const [quantity, setQuantity] = useState('10');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const qtyNum = parseInt(quantity, 10) || 0;
  const previewQty =
    type === 'Stock Reduced'
      ? product.quantity - qtyNum
      : type === 'Adjustment'
        ? qtyNum
        : product.quantity + qtyNum;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError('Enter a positive whole number.');
      return;
    }
    if (previewQty < 0) {
      setError(`Cannot reduce below 0. Available quantity is ${product.quantity}.`);
      return;
    }
    const res = onConfirm({
      productId: product.id,
      type,
      quantity: qtyNum,
      note,
    });
    if (res?.error) {
      setError(res.error);
      return;
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Movement Type</label>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setError('');
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          {MOVEMENT_TYPES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">
          {type === 'Adjustment' ? 'New Exact Stock Quantity' : 'Quantity'}
        </label>
        <input
          type="number"
          min="1"
          step="1"
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            setError('');
          }}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
        />
        {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      </div>

      <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        Updated Stock Preview:{' '}
        <span className="font-semibold text-slate-900">
          {product.quantity} → {Math.max(0, previewQty)}
        </span>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-700">Reason / Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g., Supplier delivery, damaged goods, customer return"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Update Stock
        </button>
      </div>
    </form>
  );
}

export function StockAdjustmentModal({ isOpen, onClose, product, onConfirm }) {
  if (!product) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Adjust Stock · ${product.name}`}
      subtitle={`SKU: ${product.sku} · Current Available: ${product.quantity}`}
      maxWidth="max-w-md"
    >
      {isOpen && (
        <StockAdjustmentForm
          key={product.id}
          product={product}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
