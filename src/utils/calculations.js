/**
 * Pure financial and inventory calculation helpers.
 */

/**
 * Round a numeric value safely to two decimal places.
 * @param {number} value
 * @returns {number}
 */
export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Compute line-item total from quantity and unit price.
 * @param {number} quantity
 * @param {number} unitPrice
 * @returns {number}
 */
export function calculateItemTotal(quantity, unitPrice) {
  const qty = Math.max(0, Number(quantity) || 0);
  const price = Math.max(0, Number(unitPrice) || 0);
  return roundCurrency(qty * price);
}

/**
 * Compute invoice subtotal across line items.
 * @param {Array<{quantity: number, unitPrice: number}>} items
 * @returns {number}
 */
export function calculateSubtotal(items = []) {
  const total = items.reduce(
    (sum, item) => sum + calculateItemTotal(item.quantity, item.unitPrice),
    0
  );
  return roundCurrency(total);
}

/**
 * Compute discount amount from subtotal and discount configuration.
 * @param {number} subtotal
 * @param {'percent'|'fixed'} discountType
 * @param {number} discountValue
 * @returns {number}
 */
export function calculateDiscountAmount(subtotal, discountType, discountValue) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const safeValue = Math.max(0, Number(discountValue) || 0);

  if (discountType === 'percent') {
    const clampedPercent = Math.min(100, safeValue);
    return roundCurrency((safeSubtotal * clampedPercent) / 100);
  }

  return roundCurrency(Math.min(safeSubtotal, safeValue));
}

/**
 * Compute tax amount on taxable amount (after discount).
 * @param {number} taxableAmount
 * @param {number} taxRatePercentage
 * @returns {number}
 */
export function calculateTaxAmount(taxableAmount, taxRatePercentage) {
  const base = Math.max(0, Number(taxableAmount) || 0);
  const rate = Math.max(0, Number(taxRatePercentage) || 0);
  return roundCurrency((base * rate) / 100);
}

/**
 * Calculate all invoice summary totals consistently.
 * @param {Array} items
 * @param {'percent'|'fixed'} discountType
 * @param {number} discountValue
 * @param {number} taxRate
 * @returns {{ subtotal: number, discountAmount: number, taxableAmount: number, taxAmount: number, grandTotal: number }}
 */
export function calculateInvoiceTotals(items = [], discountType = 'percent', discountValue = 0, taxRate = 5) {
  const subtotal = calculateSubtotal(items);
  const discountAmount = calculateDiscountAmount(subtotal, discountType, discountValue);
  const taxableAmount = roundCurrency(Math.max(0, subtotal - discountAmount));
  const taxAmount = calculateTaxAmount(taxableAmount, taxRate);
  const grandTotal = roundCurrency(taxableAmount + taxAmount);

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

/**
 * Determine stock status label based on available quantity and configured minimum stock level.
 * @param {number} quantity
 * @param {number} minStockLevel
 * @returns {'Out of Stock'|'Low Stock'|'In Stock'}
 */
export function getStockStatus(quantity, minStockLevel) {
  const qty = Number(quantity) || 0;
  const min = Number(minStockLevel) || 0;
  if (qty <= 0) return 'Out of Stock';
  if (qty <= min) return 'Low Stock';
  return 'In Stock';
}
