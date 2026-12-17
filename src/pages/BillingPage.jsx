import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  FileText,
  IndianRupee,
  Plus,
  Trash2,
} from 'lucide-react';
import { PaymentMethodPanel } from '../components/billing/PaymentMethodPanel';
import { PrintableInvoice } from '../components/billing/PrintableInvoice';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { useHRC } from '../context/HRCContext';
import { generateInvoiceNumber } from '../services/storageService';
import { calculateInvoiceTotals, calculateItemTotal, roundCurrency } from '../utils/calculations';
import { getDateRangeBounds, isWithinDateBounds } from '../utils/dateFilters';
import { formatCurrency, toISODateInput } from '../utils/formatters';
import { validateInvoiceDraft } from '../utils/validators';

const ORDER_TYPES = ['Restaurant', 'Café', 'Hotel'];

export function BillingPage() {
  const { state, createInvoiceAndPay, retryOrSettleInvoice } = useHRC();
  const [searchParams, setSearchParams] = useSearchParams();

  const openOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'Open'),
    [state.orders]
  );
  const activeProducts = useMemo(
    () => state.products.filter((p) => p.status !== 'archived'),
    [state.products]
  );
  const sellableProducts = useMemo(
    () => activeProducts.filter((p) => Number(p.sellingPrice) > 0),
    [activeProducts]
  );

  const initialOrder = useMemo(() => {
    const paramOrderId = searchParams.get('orderId');
    if (!paramOrderId) return null;
    return state.orders.find((o) => o.id === paramOrderId && o.status === 'Open') || null;
  }, [searchParams, state.orders]);

  const initialCustomer = useMemo(() => {
    const cid = initialOrder?.customerId || state.customers[0]?.id || '';
    return state.customers.find((c) => c.id === cid) || null;
  }, [initialOrder, state.customers]);

  const [selectedOrderId, setSelectedOrderId] = useState(() => initialOrder?.id || '');
  const [manualOrderId, setManualOrderId] = useState(() => initialOrder?.orderNumber || '');
  const [customerId, setCustomerId] = useState(() => initialCustomer?.id || '');
  const [customerName, setCustomerName] = useState(() => initialCustomer?.name || '');
  const [customerPhone, setCustomerPhone] = useState(() => initialCustomer?.phone || '');
  const [orderType, setOrderType] = useState(() => initialOrder?.orderType || 'Café');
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

  const [catalogProductId, setCatalogProductId] = useState(
    () => sellableProducts[0]?.id || activeProducts[0]?.id || ''
  );
  const [catalogQty, setCatalogQty] = useState(1);

  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');
  const [customItemQty, setCustomItemQty] = useState(1);

  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [simulatedOutcome, setSimulatedOutcome] = useState('Paid');
  const [validationErrors, setValidationErrors] = useState({});
  const [generatedInvoiceId, setGeneratedInvoiceId] = useState(null);

  // Billing Dashboard Summary Metrics
  const billingSummary = useMemo(() => {
    const paidInvoices = state.invoices.filter((i) => i.paymentStatus === 'Paid');
    const pendingInvoices = state.invoices.filter((i) => i.paymentStatus === 'Pending');
    const totalRevenue = roundCurrency(
      state.transactions
        .filter((t) => t.status === 'Paid')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0)
    );
    const todayBounds = getDateRangeBounds('today');
    const todayRevenue = roundCurrency(
      state.transactions
        .filter(
          (t) =>
            t.status === 'Paid' &&
            isWithinDateBounds(t.transactionDate, todayBounds.start, todayBounds.end)
        )
        .reduce((sum, t) => sum + Number(t.amount || 0), 0)
    );
    const pendingAmount = roundCurrency(
      pendingInvoices.reduce((sum, i) => sum + Number(i.grandTotal || 0), 0)
    );

    return {
      totalInvoices: state.invoices.length,
      totalRevenue,
      paidCount: paidInvoices.length,
      pendingCount: pendingInvoices.length,
      pendingAmount,
      todayRevenue,
    };
  }, [state.invoices, state.transactions]);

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

  const handleSelectCustomerPreset = (nextCustomerId) => {
    setCustomerId(nextCustomerId);
    setValidationErrors((p) => ({ ...p, customerId: undefined }));
    if (nextCustomerId === 'CUSTOM') {
      setCustomerName('');
      setCustomerPhone('');
      return;
    }
    const found = state.customers.find((c) => c.id === nextCustomerId);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone === '—' ? '' : found.phone);
    }
  };

  const handleLoadOrder = (orderId) => {
    setSelectedOrderId(orderId);
    setGeneratedInvoiceId(null);
    setValidationErrors({});
    if (!orderId) {
      setManualOrderId('');
      setItems([]);
      setOrderType('Café');
      setSourceLabel('Café Counter');
      return;
    }
    const ord = openOrders.find((o) => o.id === orderId);
    if (ord) {
      const cust = state.customers.find((c) => c.id === ord.customerId);
      setCustomerId(ord.customerId || '');
      setCustomerName(cust?.name || '');
      setCustomerPhone(cust?.phone === '—' ? '' : cust?.phone || '');
      setManualOrderId(ord.orderNumber || ord.id);
      setOrderType(
        ord.orderType ||
          (ord.sourceType === 'Room' ? 'Hotel' : ord.sourceType === 'Cafe' ? 'Café' : 'Restaurant')
      );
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

  const handleAddCustomService = () => {
    const trimmed = customItemName.trim();
    const price = Number(customItemPrice);
    const qty = parseInt(customItemQty, 10) || 1;
    if (!trimmed) {
      setValidationErrors((prev) => ({ ...prev, items: 'Enter a service or item description.' }));
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setValidationErrors((prev) => ({ ...prev, items: 'Custom item price cannot be negative.' }));
      return;
    }
    if (qty <= 0) {
      setValidationErrors((prev) => ({ ...prev, items: 'Quantity must be at least 1.' }));
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        productId: null,
        name: trimmed,
        quantity: qty,
        unitPrice: price,
      },
    ]);
    setCustomItemName('');
    setCustomItemPrice('');
    setCustomItemQty(1);
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleUpdateItemQty = (index, rawVal) => {
    const parsed = rawVal === '' ? '' : Number(rawVal);
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, quantity: parsed } : item))
    );
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleUpdateItemPrice = (index, rawVal) => {
    const parsed = rawVal === '' ? '' : Number(rawVal);
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, unitPrice: parsed } : item))
    );
    setValidationErrors((prev) => ({ ...prev, items: undefined }));
  };

  const handleRemoveItem = (index) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleProcessPayment = () => {
    // If an invoice was just generated in this session with Pending/Failed, settle it instead of creating a duplicate
    if (generatedInvoice) {
      return retryOrSettleInvoice({
        invoiceId: generatedInvoice.id,
        paymentMethod,
        simulatedStatus: simulatedOutcome,
      });
    }

    const check = validateInvoiceDraft({
      customerId: customerId === 'CUSTOM' ? '' : customerId,
      customerName,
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
      customerId: customerId === 'CUSTOM' ? '' : customerId,
      customerName,
      customerPhone,
      orderType,
      sourceLabel,
      orderId: selectedOrderId || manualOrderId.trim() || null,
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
    setManualOrderId('');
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
      {/* Billing Dashboard Summary Cards */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Invoices"
          value={billingSummary.totalInvoices}
          subtitle="All generated bills"
          icon={FileText}
          tone="indigo"
        />
        <StatCard
          title="Total Revenue"
          value={formatCurrency(billingSummary.totalRevenue)}
          subtitle="Collected paid volume"
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          title="Paid Invoices"
          value={billingSummary.paidCount}
          subtitle="Settled transactions"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={billingSummary.pendingCount}
          subtitle={`${formatCurrency(billingSummary.pendingAmount)} awaiting`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(billingSummary.todayRevenue)}
          subtitle="Paid today"
          icon={IndianRupee}
          tone="slate"
        />
      </div>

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
                to={`/invoices/${generatedInvoice.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5" />
                View Invoice Details
              </Link>
              <Link
                to="/invoices"
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Invoice History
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
                    Retrieve an open order or compose a new HRC invoice
                  </p>
                </div>
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                  Invoice #: {previewInvoiceNumber}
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
                    Order ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={manualOrderId}
                    onChange={(e) => setManualOrderId(e.target.value)}
                    placeholder="e.g., ORD-5010"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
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
                    Saved Customer Preset
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => handleSelectCustomerPreset(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="CUSTOM">+ Enter Custom Customer</option>
                    {state.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Customer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setValidationErrors((p) => ({ ...p, customerId: undefined }));
                    }}
                    placeholder="Enter guest or customer name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  {validationErrors.customerId && (
                    <p className="mt-1 text-xs text-rose-600">{validationErrors.customerId}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Customer Contact
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98xxx xxxxx"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Order Type
                  </label>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {ORDER_TYPES.map((ot) => (
                      <option key={ot} value={ot}>
                        {ot}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Room Number / Table Number
                  </label>
                  <select
                    value={unitOptions.includes(sourceLabel) ? sourceLabel : '__custom'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom') {
                        setSourceLabel(e.target.value);
                      }
                    }}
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
                  <h2 className="text-sm font-semibold text-slate-900">2. Items &amp; Services</h2>
                  <p className="text-xs text-slate-500">
                    Add catalog items or custom services, adjust quantities, or remove items
                  </p>
                </div>
              </div>

              {/* Add Item Bar (Catalog) */}
              <div className="mb-3 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <select
                  value={catalogProductId}
                  onChange={(e) => setCatalogProductId(e.target.value)}
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {(sellableProducts.length ? sellableProducts : activeProducts).map((p) => {
                    const out = p.trackStock !== false && p.quantity <= 0;
                    return (
                      <option key={p.id} value={p.id} disabled={out}>
                        {p.name} — {formatCurrency(p.sellingPrice)}
                        {p.trackStock !== false ? ` (Stock: ${p.quantity} ${p.unit || 'pcs'})` : ''}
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

              {/* Custom Service / Misc Item Entry */}
              <div className="mb-4 flex flex-wrap gap-2 rounded-lg border border-dashed border-slate-300 bg-white p-3">
                <input
                  type="text"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="Custom service (e.g., Laundry, Airport Pickup)"
                  className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={customItemPrice}
                  onChange={(e) => setCustomItemPrice(e.target.value)}
                  placeholder="Price (₹)"
                  className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums focus:border-indigo-500 focus:outline-none"
                />
                <input
                  type="number"
                  min="1"
                  value={customItemQty}
                  onChange={(e) => setCustomItemQty(e.target.value)}
                  className="w-16 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums focus:border-indigo-500 focus:outline-none"
                  aria-label="Custom item quantity"
                />
                <button
                  type="button"
                  onClick={handleAddCustomService}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  + Custom Line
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
                  No items added yet. Select an open order above, pick catalog items, or add a custom service.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Item / Service</th>
                        <th className="px-3 py-2.5 w-24">Qty</th>
                        <th className="px-3 py-2.5 w-28">Unit Price</th>
                        <th className="px-3 py-2.5 text-right">Item Total</th>
                        <th className="px-3 py-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((item, idx) => {
                        const stockProd = item.productId
                          ? state.products.find((p) => p.id === item.productId)
                          : null;
                        return (
                          <tr key={`${item.productId || item.name}-${idx}`}>
                            <td className="px-3 py-3">
                              <p className="font-medium text-slate-900">{item.name}</p>
                              {stockProd && stockProd.trackStock !== false && (
                                <p className="text-[11px] text-slate-400">
                                  Available: {stockProd.quantity} {stockProd.unit || 'pcs'}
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
                3. Discount, Tax / GST &amp; Summary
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
                    Tax / GST (%)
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
                  <span>GST / Tax ({Number(taxRate) || 0}%)</span>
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
