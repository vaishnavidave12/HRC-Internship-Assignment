import { roundCurrency } from '../utils/calculations.js';
import { generateId } from './storageService.js';

/**
 * Add a new product to inventory and log initial stock movement if quantity > 0.
 */
export function addInventoryProduct(state, form) {
  const nowIso = new Date().toISOString();
  const qty = Number(form.quantity) || 0;

  const newProduct = {
    id: generateId('PRD'),
    sku: form.sku.trim().toUpperCase(),
    name: form.name.trim(),
    category: form.category.trim(),
    unit: (form.unit || 'pcs').trim(),
    description: (form.description || '').trim(),
    purchasePrice: roundCurrency(form.purchasePrice || 0),
    sellingPrice: roundCurrency(form.sellingPrice),
    quantity: qty,
    minStockLevel: Number(form.minStockLevel) || 0,
    supplier: (form.supplier || '').trim() || 'General Supplier',
    trackStock: form.trackStock !== false,
    status: 'active',
    updatedAt: nowIso,
  };

  const nextMovements = [...state.stockMovements];
  if (qty > 0) {
    nextMovements.unshift({
      id: generateId('MOV'),
      productId: newProduct.id,
      productName: newProduct.name,
      sku: newProduct.sku,
      type: 'Stock Added',
      quantityChange: qty,
      previousQty: 0,
      newQty: qty,
      referenceId: 'INIT-STOCK',
      note: 'Initial stock on product creation',
      createdAt: nowIso,
    });
  }

  return {
    nextState: {
      ...state,
      products: [newProduct, ...state.products],
      stockMovements: nextMovements,
    },
    product: newProduct,
  };
}

/**
 * Update an existing inventory product and log stock adjustment if quantity changed.
 */
export function updateInventoryProduct(state, productId, form) {
  const existing = state.products.find((p) => p.id === productId);
  if (!existing) {
    return { error: 'Product not found.' };
  }

  const nowIso = new Date().toISOString();
  const prevQty = Number(existing.quantity) || 0;
  const newQty = Number(form.quantity) || 0;
  const delta = newQty - prevQty;

  const updatedProduct = {
    ...existing,
    sku: form.sku.trim().toUpperCase(),
    name: form.name.trim(),
    category: form.category.trim(),
    unit: (form.unit || existing.unit || 'pcs').trim(),
    description: (form.description || '').trim(),
    purchasePrice: roundCurrency(form.purchasePrice || 0),
    sellingPrice: roundCurrency(form.sellingPrice),
    quantity: newQty,
    minStockLevel: Number(form.minStockLevel) || 0,
    supplier: (form.supplier || '').trim() || 'General Supplier',
    trackStock: form.trackStock !== false,
    updatedAt: nowIso,
  };

  const nextMovements = [...state.stockMovements];
  if (delta !== 0) {
    nextMovements.unshift({
      id: generateId('MOV'),
      productId: updatedProduct.id,
      productName: updatedProduct.name,
      sku: updatedProduct.sku,
      type: delta > 0 ? 'Stock Added' : 'Stock Reduced',
      quantityChange: delta,
      previousQty: prevQty,
      newQty,
      referenceId: 'EDIT-FORM',
      note: form.adjustmentNote?.trim() || 'Quantity updated via Edit Stock form',
      createdAt: nowIso,
    });
  }

  return {
    nextState: {
      ...state,
      products: state.products.map((p) => (p.id === productId ? updatedProduct : p)),
      stockMovements: nextMovements,
    },
    product: updatedProduct,
  };
}

/**
 * Record an explicit stock movement (Stock Added, Stock Reduced, Adjustment, Return).
 */
export function recordStockAdjustment(state, { productId, type, quantity, note }) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return { error: 'Product not found.' };

  const qtyNum = Number(quantity);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isInteger(qtyNum)) {
    return { error: 'Adjustment quantity must be a positive whole number.' };
  }

  const prevQty = Number(product.quantity) || 0;
  let signedDelta = qtyNum;

  if (type === 'Stock Reduced') {
    signedDelta = -qtyNum;
  } else if (type === 'Adjustment') {
    // Allow setting exact count or adjusting; here Adjustment interprets target or delta
    signedDelta = qtyNum - prevQty;
  }

  const newQty = prevQty + signedDelta;
  if (newQty < 0) {
    return {
      error: `Cannot reduce by ${qtyNum}. Only ${prevQty} units available in stock.`,
    };
  }

  const nowIso = new Date().toISOString();
  const updatedProduct = {
    ...product,
    quantity: newQty,
    updatedAt: nowIso,
  };

  const movement = {
    id: generateId('MOV'),
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type,
    quantityChange: signedDelta,
    previousQty: prevQty,
    newQty,
    referenceId: `STK-${Date.now().toString().slice(-5)}`,
    note: note?.trim() || `${type} recorded`,
    createdAt: nowIso,
  };

  return {
    nextState: {
      ...state,
      products: state.products.map((p) => (p.id === productId ? updatedProduct : p)),
      stockMovements: [movement, ...state.stockMovements],
    },
    product: updatedProduct,
    movement,
  };
}

/**
 * Check whether a product is referenced by historical invoices or open orders.
 */
export function isProductReferenced(state, productId) {
  const inInvoice = state.invoices.some((inv) =>
    inv.items.some((item) => item.productId === productId)
  );
  const inOrder = state.orders.some((ord) =>
    ord.items.some((item) => item.productId === productId)
  );
  return inInvoice || inOrder;
}

/**
 * Safely archive a referenced product (or delete if unreferenced).
 */
export function safeDeleteOrArchiveProduct(state, productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return { error: 'Product not found.' };

  const referenced = isProductReferenced(state, productId);
  const nowIso = new Date().toISOString();

  if (referenced) {
    const nextProducts = state.products.map((p) =>
      p.id === productId ? { ...p, status: 'archived', updatedAt: nowIso } : p
    );
    return {
      action: 'archived',
      productName: product.name,
      nextState: { ...state, products: nextProducts },
    };
  }

  return {
    action: 'deleted',
    productName: product.name,
    nextState: {
      ...state,
      products: state.products.filter((p) => p.id !== productId),
    },
  };
}

/**
 * Restore an archived product back to active inventory.
 */
export function restoreArchivedProduct(state, productId) {
  const nowIso = new Date().toISOString();
  return {
    ...state,
    products: state.products.map((p) =>
      p.id === productId ? { ...p, status: 'active', updatedAt: nowIso } : p
    ),
  };
}
