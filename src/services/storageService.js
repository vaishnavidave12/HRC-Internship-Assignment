import { createSeedData } from '../data/seedData.js';

const STORAGE_KEY = 'hrc_portal_state_v1';

function inferOrderType(sourceLabel = '', sourceType = '') {
  const s = `${sourceType} ${sourceLabel}`.toLowerCase();
  if (s.includes('room')) return 'Hotel';
  if (s.includes('café') || s.includes('cafe') || s.includes('patio') || s.includes('lounge')) {
    return 'Café';
  }
  return 'Restaurant';
}

function normalizePaymentMethod(method) {
  if (method === 'Credit Card' || method === 'Debit Card') return 'Credit / Debit Card';
  if (method === 'Net Banking') return 'Bank Transfer';
  return method || 'Cash';
}

/**
 * Load persisted HRC state from localStorage, or seed initial data on first run.
 * Gracefully recovers if stored JSON is corrupted or missing fields.
 */
export function loadPortalState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedData();
      savePortalState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid stored portal payload');
    }
    const fallback = createSeedData();
    const products = (Array.isArray(parsed.products) ? parsed.products : fallback.products).map(
      (p) => ({
        ...p,
        unit: p.unit || 'pcs',
      })
    );
    const invoices = (Array.isArray(parsed.invoices) ? parsed.invoices : fallback.invoices).map(
      (inv) => ({
        ...inv,
        orderType: inv.orderType || inferOrderType(inv.sourceLabel),
        paymentMethod: normalizePaymentMethod(inv.paymentMethod),
      })
    );
    const invoiceById = new Map(invoices.map((i) => [i.id, i]));
    const transactions = (
      Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions
    ).map((txn) => {
      const linked = invoiceById.get(txn.invoiceId);
      return {
        ...txn,
        customerName: txn.customerName || linked?.customerName || 'Guest',
        paymentMethod: normalizePaymentMethod(txn.paymentMethod),
      };
    });
    const orders = (Array.isArray(parsed.orders) ? parsed.orders : fallback.orders).map((ord) => ({
      ...ord,
      orderType: ord.orderType || inferOrderType(ord.sourceLabel, ord.sourceType),
    }));

    return {
      businessInfo: parsed.businessInfo || fallback.businessInfo,
      customers: Array.isArray(parsed.customers) ? parsed.customers : fallback.customers,
      tables: Array.isArray(parsed.tables) ? parsed.tables : fallback.tables,
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : fallback.rooms,
      products,
      orders,
      invoices,
      transactions,
      stockMovements: Array.isArray(parsed.stockMovements)
        ? parsed.stockMovements
        : fallback.stockMovements,
    };
  } catch (err) {
    console.error('Failed to read HRC portal state from localStorage:', err);
    const seeded = createSeedData();
    savePortalState(seeded);
    return seeded;
  }
}

/**
 * Persist HRC state into localStorage.
 * @param {object} state
 */
export function savePortalState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save HRC portal state to localStorage:', err);
  }
}

/**
 * Reset portal state back to default seed data.
 */
export function resetPortalState() {
  const seeded = createSeedData();
  savePortalState(seeded);
  return seeded;
}

/**
 * Generate sequential unique IDs with a readable prefix.
 */
export function generateId(prefix) {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

/**
 * Generate sequential invoice number (e.g., INV-2026-1006).
 * @param {Array} existingInvoices
 * @returns {string}
 */
export function generateInvoiceNumber(existingInvoices = []) {
  const year = new Date().getFullYear();
  let maxSeq = 1005;
  for (const inv of existingInvoices) {
    const match = String(inv.invoiceNumber || '').match(/(\d+)$/);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `INV-${year}-${maxSeq + 1}`;
}
