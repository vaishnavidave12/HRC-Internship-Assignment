import { calculateInvoiceTotals, roundCurrency } from '../utils/calculations.js';
import { generateId, generateInvoiceNumber } from './storageService.js';

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Credit / Debit Card', 'Bank Transfer'];

/**
 * Deduct inventory quantities and record 'Sale Deduction' stock movements for a paid invoice.
 */
function deductInventoryForInvoice(products, stockMovements, invoice) {
  const nowIso = new Date().toISOString();
  const nextMovements = [...stockMovements];
  const itemQtyByProduct = new Map();

  for (const item of invoice.items) {
    if (!item.productId) continue;
    const prev = itemQtyByProduct.get(item.productId) || 0;
    itemQtyByProduct.set(item.productId, prev + Number(item.quantity || 0));
  }

  const nextProducts = products.map((product) => {
    const soldQty = itemQtyByProduct.get(product.id);
    if (!soldQty || product.trackStock === false) return product;

    const previousQty = Number(product.quantity) || 0;
    const newQty = Math.max(0, previousQty - soldQty);

    nextMovements.unshift({
      id: generateId('MOV'),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: 'Sale Deduction',
      quantityChange: -soldQty,
      previousQty,
      newQty,
      referenceId: invoice.invoiceNumber,
      note: `Stock deducted for paid invoice ${invoice.invoiceNumber}`,
      createdAt: nowIso,
    });

    return {
      ...product,
      quantity: newQty,
      updatedAt: nowIso,
    };
  });

  return { nextProducts, nextMovements };
}

function generateSimReference(method) {
  const prefixMap = {
    Cash: 'CSH',
    UPI: 'UPI',
    'Credit / Debit Card': 'CRD',
    'Bank Transfer': 'BNK',
    'Credit Card': 'CRD',
    'Debit Card': 'DEB',
    'Net Banking': 'BNK',
  };
  const code = prefixMap[method] || 'PAY';
  const num = Math.floor(100000 + Math.random() * 900000);
  return `SIM-${code}-${num}`;
}

/**
 * Create a new invoice and process its simulated payment transaction.
 */
export function createInvoiceWithPayment(state, draft) {
  const {
    customerId = '',
    customerName = '',
    customerPhone = '',
    orderType = 'Restaurant',
    sourceLabel = 'Counter',
    orderId = null,
    items = [],
    discountType = 'percent',
    discountValue = 0,
    taxRate = 5,
    invoiceDate,
    paymentMethod,
    simulatedStatus = 'Paid',
    failureReason = '',
  } = draft;

  const existingCustomer = customerId
    ? state.customers.find((c) => c.id === customerId)
    : null;
  const resolvedCustomerName = (customerName || existingCustomer?.name || '').trim();
  const resolvedCustomerPhone = (customerPhone || existingCustomer?.phone || '—').trim();

  if (!resolvedCustomerName) {
    return { error: 'Customer name is required.' };
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { error: 'Please select a valid payment method.' };
  }

  // Validate stock availability before finalizing a Paid transaction
  if (simulatedStatus === 'Paid') {
    for (const item of items) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod && prod.trackStock !== false && Number(item.quantity) > Number(prod.quantity)) {
        return {
          error: `Insufficient stock for "${prod.name}". Available: ${prod.quantity}, requested: ${item.quantity}.`,
        };
      }
    }
  }

  const totals = calculateInvoiceTotals(items, discountType, discountValue, taxRate);
  const nowIso = new Date().toISOString();
  const resolvedDate = invoiceDate ? new Date(`${invoiceDate}T12:00:00`).toISOString() : nowIso;
  const invoiceNumber = generateInvoiceNumber(state.invoices);
  const invoiceId = generateId('INV');

  const newInvoice = {
    id: invoiceId,
    invoiceNumber,
    invoiceDate: resolvedDate,
    customerId: existingCustomer?.id || null,
    customerName: resolvedCustomerName,
    customerPhone: resolvedCustomerPhone,
    orderType,
    sourceLabel,
    orderId: orderId || null,
    items: items.map((it) => ({
      productId: it.productId || null,
      name: it.name,
      quantity: Number(it.quantity),
      unitPrice: roundCurrency(it.unitPrice),
    })),
    subtotal: totals.subtotal,
    discountType,
    discountValue: Number(discountValue) || 0,
    discountAmount: totals.discountAmount,
    taxRate: Number(taxRate) || 0,
    taxAmount: totals.taxAmount,
    grandTotal: totals.grandTotal,
    paymentStatus: simulatedStatus,
    paymentMethod,
    createdAt: nowIso,
  };

  const newTransaction = {
    id: generateId('TXN'),
    invoiceId,
    invoiceNumber,
    customerName: resolvedCustomerName,
    transactionDate: nowIso,
    paymentMethod,
    amount: totals.grandTotal,
    status: simulatedStatus,
    referenceCode: generateSimReference(paymentMethod),
    ...(simulatedStatus === 'Failed'
      ? { failureReason: failureReason || 'Simulated payment authorization declined' }
      : {}),
  };

  let nextProducts = state.products;
  let nextMovements = state.stockMovements;
  let nextOrders = state.orders;
  let nextTables = state.tables;

  if (simulatedStatus === 'Paid') {
    const deducted = deductInventoryForInvoice(state.products, state.stockMovements, newInvoice);
    nextProducts = deducted.nextProducts;
    nextMovements = deducted.nextMovements;

    if (orderId) {
      const targetOrder = state.orders.find((o) => o.id === orderId);
      nextOrders = state.orders.map((o) => (o.id === orderId ? { ...o, status: 'Billed' } : o));
      if (targetOrder?.sourceType === 'Table' || targetOrder?.sourceType === 'Cafe') {
        nextTables = state.tables.map((t) =>
          t.id === targetOrder.sourceId ? { ...t, status: 'Available' } : t
        );
      }
    }
  }

  const nextState = {
    ...state,
    invoices: [newInvoice, ...state.invoices],
    transactions: [newTransaction, ...state.transactions],
    products: nextProducts,
    stockMovements: nextMovements,
    orders: nextOrders,
    tables: nextTables,
  };

  return { nextState, invoice: newInvoice, transaction: newTransaction };
}

/**
 * Settle or retry payment for an existing Pending or Failed invoice.
 * Enforces duplicate successful payment prevention.
 */
export function processExistingInvoicePayment(
  state,
  { invoiceId, paymentMethod, simulatedStatus = 'Paid', failureReason = '' }
) {
  const invoice = state.invoices.find((inv) => inv.id === invoiceId);
  if (!invoice) {
    return { error: 'Invoice record not found.' };
  }

  const alreadyPaidTxn = state.transactions.find(
    (t) => t.invoiceId === invoiceId && t.status === 'Paid'
  );
  if (invoice.paymentStatus === 'Paid' || alreadyPaidTxn) {
    return {
      error: `Duplicate payment blocked: Invoice ${invoice.invoiceNumber} already has a completed payment.`,
    };
  }

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return { error: 'Please select a valid payment method.' };
  }

  if (simulatedStatus === 'Paid') {
    for (const item of invoice.items) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod && prod.trackStock !== false && Number(item.quantity) > Number(prod.quantity)) {
        return {
          error: `Insufficient stock for "${prod.name}" to complete payment. Available: ${prod.quantity}.`,
        };
      }
    }
  }

  const nowIso = new Date().toISOString();
  const newTransaction = {
    id: generateId('TXN'),
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    customerName: invoice.customerName,
    transactionDate: nowIso,
    paymentMethod,
    amount: invoice.grandTotal,
    status: simulatedStatus,
    referenceCode: generateSimReference(paymentMethod),
    ...(simulatedStatus === 'Failed'
      ? { failureReason: failureReason || 'Simulated payment authorization declined' }
      : {}),
  };

  const updatedInvoice = {
    ...invoice,
    paymentStatus: simulatedStatus,
    paymentMethod,
  };

  let nextProducts = state.products;
  let nextMovements = state.stockMovements;
  let nextOrders = state.orders;
  let nextTables = state.tables;

  if (simulatedStatus === 'Paid') {
    const deducted = deductInventoryForInvoice(state.products, state.stockMovements, updatedInvoice);
    nextProducts = deducted.nextProducts;
    nextMovements = deducted.nextMovements;

    if (invoice.orderId) {
      const targetOrder = state.orders.find((o) => o.id === invoice.orderId);
      nextOrders = state.orders.map((o) =>
        o.id === invoice.orderId ? { ...o, status: 'Billed' } : o
      );
      if (targetOrder?.sourceType === 'Table' || targetOrder?.sourceType === 'Cafe') {
        nextTables = state.tables.map((t) =>
          t.id === targetOrder.sourceId ? { ...t, status: 'Available' } : t
        );
      }
    }
  }

  const nextState = {
    ...state,
    invoices: state.invoices.map((inv) => (inv.id === invoiceId ? updatedInvoice : inv)),
    transactions: [newTransaction, ...state.transactions],
    products: nextProducts,
    stockMovements: nextMovements,
    orders: nextOrders,
    tables: nextTables,
  };

  return { nextState, invoice: updatedInvoice, transaction: newTransaction };
}
