/**
 * Form and business-rule validators for billing and inventory.
 */

/**
 * Validate an invoice draft before creation or payment.
 * @param {object} params
 * @param {string} params.customerId
 * @param {Array} params.items
 * @param {'percent'|'fixed'} params.discountType
 * @param {number} params.discountValue
 * @param {number} params.taxRate
 * @param {number} params.subtotal
 * @param {Array} params.products
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateInvoiceDraft({
  customerId,
  customerName,
  items = [],
  discountType,
  discountValue,
  taxRate,
  subtotal,
  products = [],
}) {
  const errors = {};

  if (!customerId && !(customerName || '').trim()) {
    errors.customerId = 'Please select a customer or enter a customer name.';
  }

  if (!items.length) {
    errors.items = 'Add at least one product or service item to the invoice.';
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

  for (const item of items) {
    const qty = Number(item.quantity);
    const price = Number(item.unitPrice);

    if (!(item.name || '').trim()) {
      errors.items = 'Every invoice item must have a valid item or service name.';
      break;
    }

    if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
      errors.items = `Invalid quantity for "${item.name}". Quantity must be a positive whole number.`;
      break;
    }

    if (!Number.isFinite(price) || price < 0) {
      errors.items = `Invalid price for "${item.name}". Unit price cannot be negative.`;
      break;
    }

    const stockProduct = productMap.get(item.productId);
    if (stockProduct && stockProduct.trackStock !== false && qty > stockProduct.quantity) {
      errors.items = `Insufficient stock for "${item.name}". Available: ${stockProduct.quantity}.`;
      break;
    }
  }

  const dVal = Number(discountValue);
  if (!Number.isFinite(dVal) || dVal < 0) {
    errors.discount = 'Discount cannot be negative.';
  } else if (discountType === 'percent' && dVal > 100) {
    errors.discount = 'Percentage discount cannot exceed 100%.';
  } else if (discountType === 'fixed' && dVal > subtotal) {
    errors.discount = 'Fixed discount cannot exceed the subtotal.';
  }

  const tRate = Number(taxRate);
  if (!Number.isFinite(tRate) || tRate < 0 || tRate > 100) {
    errors.taxRate = 'Tax rate must be between 0% and 100%.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validate inventory product create/update payload.
 * @param {object} form
 * @param {Array} existingProducts
 * @param {string|null} editingId
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateProductForm(form, existingProducts = [], editingId = null) {
  const errors = {};
  const trimmedName = (form.name || '').trim();
  const trimmedSku = (form.sku || '').trim().toUpperCase();
  const trimmedCategory = (form.category || '').trim();
  const trimmedUnit = (form.unit || '').trim();

  if (!trimmedName) {
    errors.name = 'Product name is required.';
  }

  if (!trimmedSku) {
    errors.sku = 'Product SKU is required.';
  } else {
    const duplicate = existingProducts.find(
      (p) => p.sku.trim().toUpperCase() === trimmedSku && p.id !== editingId
    );
    if (duplicate) {
      errors.sku = `SKU "${trimmedSku}" already exists on "${duplicate.name}".`;
    }
  }

  if (!trimmedCategory) {
    errors.category = 'Category is required.';
  }

  if (!trimmedUnit) {
    errors.unit = 'Unit is required (e.g., kg, L, pcs, pkt).';
  }

  const purchasePrice = form.purchasePrice === '' ? 0 : Number(form.purchasePrice);
  const sellingPrice = Number(form.sellingPrice);
  const quantity = Number(form.quantity);
  const minStockLevel = Number(form.minStockLevel);

  if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
    errors.purchasePrice = 'Purchase price cannot be negative.';
  }

  if (form.sellingPrice === '' || !Number.isFinite(sellingPrice) || sellingPrice < 0) {
    errors.sellingPrice = 'Selling price is required and cannot be negative.';
  }

  if (form.quantity === '' || !Number.isFinite(quantity) || quantity < 0 || !Number.isInteger(quantity)) {
    errors.quantity = 'Available quantity must be a non-negative whole number.';
  }

  if (
    form.minStockLevel === '' ||
    !Number.isFinite(minStockLevel) ||
    minStockLevel < 0 ||
    !Number.isInteger(minStockLevel)
  ) {
    errors.minStockLevel = 'Minimum stock level must be a non-negative whole number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
