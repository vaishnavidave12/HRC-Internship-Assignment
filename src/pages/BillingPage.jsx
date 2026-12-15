import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Plus,
  Trash2,
} from 'lucide-react';
import { PaymentMethodPanel } from '../components/billing/PaymentMethodPanel';
import { PrintableInvoice } from '../components/billing/PrintableInvoice';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { generateInvoiceNumber } from '../services/storageService';
import { calculateInvoiceTotals, calculateItemTotal } from '../utils/calculations';
import { formatCurrency, toISODateInput } from '../utils/formatters';
import { validateInvoiceDraft } from '../utils/validators';

export function BillingPage() {
  const { state, createInvoiceAndPay, retryOrSettleInvoice } = useHRC();
  const [searchParams, setSearchParams] = useSearchParams();

  const openOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'Open'),
    [state.orders]
  );
  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status === 'active'),
    [state.products]
  );

  const initialOrder = useMemo(() => {
    const paramOrderId = searchParams.get('orderId');
    if (!paramOrderId) return null;
    return state.orders.find((o) => o.id === paramOrderId && o.status === 'Open') || null;
  }, [searchParams, state.orders]);

  const [selectedOrderId, setSelectedOrderId] = useState(() => initialOrder?.id || '');
  const [customerId, setCustomerId] = useState(
    () => initialOrder?.customerId || state.customers[0]?.id || ''
  );
  const [sourceLabel, setSourceLabel] = useState(
    () => initialOrder?.sourceLabel || 'Café Counter'
  );
  const [invoiceDate, setInvoiceDate] = useState(() => toISODateInput());
  const [items, setItems] = useState(() =>
    initialOrder ? initialOrder.items.map((it) => ({ ...it })) : []
  );
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState(0);
  const [taxRate, setTaxRate] = useState(state.businessInfo?.defaultTaxRate ?? 5);

  const [catalogProductId, setCatalogProductId] = useState(activeProducts[0]?.id || '');
  const [catalogQty, setCatalogQty] = useState(1);

  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [simulatedOutcome, setSimulatedOutcome] = useState('Paid');
  const [validationErrors, setValidationErrors] = useState({});
  const [generatedInvoiceId, setGeneratedInvoiceId] = useState(null);

  const previewInvoiceNumber = useMemo(
    () => generateInvoiceNumber(state.invoices),
    [state.invoices]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(items, discountType, discountValue, taxRate),
    [items, discountType, discountValue, taxRate]
  );

  const generatedInvoice = useMemo(
    () => state.invoices.find((inv) => inv.id === generatedInvoiceId) || null,
    [state.invoices, generatedInvoiceId]
  );

  const handleLoadOrder = (orderId) => {
    setSelectedOrderId(orderId);
    setGeneratedInvoiceId(null);
    setValidationErrors({});
    if (!orderId) {
      setItems([]);
      setSourceLabel('Café Counter');
      return;
    }
    const ord = openOrders.find((o) => o.id === orderId);
    if (ord) {
      setCustomerId(ord.customerId);
      setSourceLabel(ord.sourceLabel);
      setItems(ord.items.map((it) => ({ ...it })));
    }
  };

  const handleAddProduct = () => {
    const product = activeProducts.find((p) => p.id === catalogProductId);
    if (!product) return;
    const qtyToAdd = Math.max(1, parseInt(catalogQty, 10) || 1);

    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Number(i.quantity) + qtyToAdd }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          quantity: qtyToAdd,
          unitPrice: product.sellingPrice,
        },
      ];
    });
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleUpdateItemQty = (index, rawVal) => {
    const nextQty = parseInt(rawVal, 10);
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, quantity: Number.isNaN(nextQty) ? 0 : nextQty } : item
      )
    );
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleUpdateItemPrice = (index, rawVal) => {
    const nextPrice = parseFloat(rawVal);
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, unitPrice: Number.isNaN(nextPrice) ? 0 : nextPrice } : item
      )
    );
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleProcessPayment = () => {
    // If an invoice was just generated in this session with Pending/Failed, settle it instead of creating a duplicate
    if (generatedInvoice) {
      const res = retryOrSettleInvoice({
        invoiceId: generatedInvoice.id,
        paymentMethod,
        simulatedStatus: simulatedOutcome,
      });
      return res;
    }

    const check = validateInvoiceDraft({
      customerId,
      items,
      discountType,
      discountValue,
      taxRate,
      subtotal: totals.subtotal,
      products: state.products,
    });

    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }

    setValidationErrors({});
    const res = createInvoiceAndPay({
      customerId,
      sourceLabel,
      orderId: selectedOrderId || null,
      items,
      discountType,
      discountValue,
      taxRate,
      invoiceDate,
      paymentMethod,
      simulatedStatus: simulatedOutcome,
    });

    if (res?.invoice) {
      setGeneratedInvoiceId(res.invoice.id);
      if (searchParams.get('orderId')) {
        setSearchParams({});
      }
    }
  };

  const handleStartNewBill = () => {
    setGeneratedInvoiceId(null);
    setSelectedOrderId('');
    setItems([]);
    setDiscountValue(0);
    setTaxRate(state.businessInfo?.defaultTaxRate ?? 5);
    setValidationErrors({});
    setSearchParams({});
  };

  const unitOptions = [
    'Café Counter',
    ...state.tables.map((t) => t.label),
    ...state.rooms.map((r) => r.label),
  ];

  return (
    <div className="space-y-6">
      {/* If an invoice was generated, show result banner + Printable Invoice + retry option if Pending/Failed */}
      {generatedInvoice ? (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              {generatedInvoice.paymentStatus === 'Paid' ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <AlertCircle className="h-6 w-6 text-amber-600" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {generatedInvoice.invoiceNumber}
                  </h2>
                  <StatusBadge status={generatedInvoice.paymentStatus} />
                </div>
                <p className="text-xs text-slate-500">
                  {generatedInvoice.paymentStatus === 'Paid'
                    ? 'Invoice finalized, transaction logged, and inventory updated.'
                    : 'Invoice saved. Complete or retry payment below to finalize.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/invoices"
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Invoice History
              </Link>
              <button
                type="button"
                onClick={handleStartNewBill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <FilePlus2 className="h-4 w-4" />
                Create Another Bill
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <PrintableInvoice
                invoice={generatedInvoice}
                businessInfo={state.businessInfo}
                transactions={state.transactions}
              />
            </div>
            <div className="no-print xl:col-span-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">
                  Payment Settlement
                </h3>
                <PaymentMethodPanel
                  payableAmount={generatedInvoice.grandTotal}
                  selectedMethod={paymentMethod}
                  onSelectMethod={setPaymentMethod}
                  simulatedOutcome={simulatedOutcome}
                  onChangeSimulatedOutcome={setSimulatedOutcome}
                  onSubmitPayment={handleProcessPayment}
                  isPaid={generatedInvoice.paymentStatus === 'Paid'}
                  submitLabel="Retry / Complete Payment"
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Active Billing Composer */
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 7 columns: Customer, Order & Line Items */}
          <div className="space-y-6 xl:col-span-7">
            {/* Step 1: Invoice Meta, Order Retrieval, Customer & Unit */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    1. Customer &amp; Order Details
                  </h2>
                  <p className="text-xs text-slate-500">
                    Retrieve an open order or compose a new bill
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  Next Invoice: {previewInvoiceNumber}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Load Open Order (Optional)
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handleLoadOrder(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">— Direct / Walk-in Bill —</option>
                    {openOrders.map((ord) => {
                      const cust = state.customers.find((c) => c.id === ord.customerId);
                      return (
                        <option key={ord.id} value={ord.id}>
                          {ord.orderNumber} · {ord.sourceLabel} ({cust?.name || 'Guest'})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Customer <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      setValidationErrors((p) => ({ ...p, customerId: undefined }));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Select customer...</option>
                    {state.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </select>
                  {validationErrors.customerId && (
                    <p className="mt-1 text-xs text-rose-600">{validationErrors.customerId}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Table / Room / Counter
                  </label>
                  <select
                    value={sourceLabel}
                    onChange={(e) => setSourceLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {unitOptions.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Step 2: Add & Edit Line Items */}
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">2. Ordered Items</h2>
                  <p className="text-xs text-slate-500">
                    Add menu items or services, adjust quantities, or remove items
                  </p>
                </div>
              </div>

              {/* Add Item Bar */}
              <div className="mb-4 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <select
                  value={catalogProductId}
                  onChange={(e) => setCatalogProductId(e.target.value)}
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {activeProducts.map((p) => {
                    const out = p.trackStock !== false && p.quantity <= 0;
                    return (
                      <option key={p.id} value={p.id} disabled={out}>
                        {p.name} — {formatCurrency(p.sellingPrice)}
                        {p.trackStock !== false ? ` (Stock: ${p.quantity})` : ''}
                      </option>
                    );
                  })}
                </select>
                <input
                  type="number"
                  min="1"
                  value={catalogQty}
                  onChange={(e) => setCatalogQty(e.target.value)}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
                  aria-label="Quantity to add"
                />
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {validationErrors.items && (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {validationErrors.items}
                </div>
              )}

              {items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
                  No items added yet. Select an open order above or add items from the catalog.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="px-3 py-2.5 w-24">Qty</th>
                        <th className="px-3 py-2.5 w-28">Unit Price</th>
                        <th className="px-3 py-2.5 text-right">Item Total</th>
                        <th className="px-3 py-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, idx) => {
                        const stockProd = state.products.find((p) => p.id === item.productId);
                        return (
                          <tr key={`${item.productId || item.name}-${idx}`}>
                            <td className="px-3 py-3">
                              <p className="font-medium text-slate-900">{item.name}</p>
                              {stockProd && stockProd.trackStock !== false && (
                                <p className="text-[11px] text-slate-400">
                                  Available: {stockProd.quantity}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => handleUpdateItemQty(idx, e.target.value)}
                                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-3">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => handleUpdateItemPrice(idx, e.target.value)}
                                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                              {formatCurrency(calculateItemTotal(item.quantity, item.unitPrice))}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Remove ${item.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Right 5 columns: Totals + Discount/Tax + Payment Method */}
          <div className="space-y-6 xl:col-span-5">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                3. Discount, Tax &amp; Summary
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Discount
                  </label>
                  <div className="flex">
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700"
                    >
                      <option value="percent">%</option>
                      <option value="fixed">₹</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountValue}
                      onChange={(e) => {
                        setDiscountValue(e.target.value);
                        setValidationErrors((p) => ({ ...p, discount: undefined }));
                      }}
                      className="w-full rounded-r-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  {validationErrors.discount && (
                    <p className="mt-1 text-xs text-rose-600">{validationErrors.discount}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Configurable Tax (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={taxRate}
                    onChange={(e) => {
                      setTaxRate(e.target.value);
                      setValidationErrors((p) => ({ ...p, taxRate: undefined }));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                  {validationErrors.taxRate && (
                    <p className="mt-1 text-xs text-rose-600">{validationErrors.taxRate}</p>
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {formatCurrency(totals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount Applied</span>
                  <span className="tabular-nums font-medium text-rose-600">
                    -{formatCurrency(totals.discountAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({Number(taxRate) || 0}%)</span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {formatCurrency(totals.taxAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">
                4. Payment &amp; Finalize
              </h2>
              <PaymentMethodPanel
                payableAmount={totals.grandTotal}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                simulatedOutcome={simulatedOutcome}
                onChangeSimulatedOutcome={setSimulatedOutcome}
                onSubmitPayment={handleProcessPayment}
                disabled={items.length === 0}
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
