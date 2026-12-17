import { roundCurrency } from '../utils/calculations.js';
import { getDateRangeBounds, isWithinDateBounds } from '../utils/dateFilters.js';

/**
 * Compute all analytics metrics strictly from persisted invoices and transactions.
 * Failed and Pending transactions are NEVER counted toward collected revenue.
 */
export function computeSalesReport(invoices = [], transactions = [], bounds = { start: null, end: null }) {
  const { start, end } = bounds;

  const filteredTransactions = transactions.filter((txn) =>
    isWithinDateBounds(txn.transactionDate, start, end)
  );

  const filteredInvoices = invoices.filter((inv) =>
    isWithinDateBounds(inv.invoiceDate, start, end)
  );

  const paidTransactions = filteredTransactions.filter((t) => t.status === 'Paid');
  const pendingTransactions = filteredTransactions.filter((t) => t.status === 'Pending');
  const failedTransactions = filteredTransactions.filter((t) => t.status === 'Failed');

  const paidInvoices = filteredInvoices.filter((inv) => inv.paymentStatus === 'Paid');

  const totalRevenue = roundCurrency(
    paidTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
  const totalSalesCount = paidInvoices.length;
  const totalTransactionsCount = filteredTransactions.length;
  const averageOrderValue =
    paidTransactions.length > 0 ? roundCurrency(totalRevenue / paidTransactions.length) : 0;

  // Global Today / Weekly / Monthly revenue from all Paid transactions
  const allPaidTransactions = transactions.filter((t) => t.status === 'Paid');
  const todayBounds = getDateRangeBounds('today');
  const weekBounds = getDateRangeBounds('last7');
  const monthBounds = getDateRangeBounds('month');

  const todayRevenue = roundCurrency(
    allPaidTransactions
      .filter((t) => isWithinDateBounds(t.transactionDate, todayBounds.start, todayBounds.end))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
  const weeklyRevenue = roundCurrency(
    allPaidTransactions
      .filter((t) => isWithinDateBounds(t.transactionDate, weekBounds.start, weekBounds.end))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );
  const monthlyRevenue = roundCurrency(
    allPaidTransactions
      .filter((t) => isWithinDateBounds(t.transactionDate, monthBounds.start, monthBounds.end))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0)
  );

  // 1. Sales Overview Line Chart (grouped by calendar day)
  const dailyMap = new Map();
  for (const txn of paidTransactions) {
    const d = new Date(txn.transactionDate);
    if (Number.isNaN(d.getTime())) continue;
    const isoDay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
    const current = dailyMap.get(isoDay) || {
      key: isoDay,
      label,
      revenue: 0,
      orders: 0,
    };
    current.revenue = roundCurrency(current.revenue + Number(txn.amount || 0));
    current.orders += 1;
    dailyMap.set(isoDay, current);
  }
  const dailySalesSeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.key.localeCompare(b.key)
  );

  // 2. Monthly Revenue Bar Chart (Jan - Dec of active year or filtered range)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyBuckets = monthNames.map((m, idx) => ({
    monthIndex: idx,
    month: m,
    revenue: 0,
    transactions: 0,
  }));

  for (const txn of paidTransactions) {
    const d = new Date(txn.transactionDate);
    if (Number.isNaN(d.getTime())) continue;
    const mIdx = d.getMonth();
    monthlyBuckets[mIdx].revenue = roundCurrency(
      monthlyBuckets[mIdx].revenue + Number(txn.amount || 0)
    );
    monthlyBuckets[mIdx].transactions += 1;
  }

  // 3. Product-wise Sales Report (from Paid invoices only)
  const productMap = new Map();
  for (const inv of paidInvoices) {
    for (const item of inv.items || []) {
      const key = item.productId || item.name;
      const qty = Number(item.quantity || 0);
      const lineTotal = roundCurrency(qty * Number(item.unitPrice || 0));
      const existing = productMap.get(key) || {
        productId: key,
        name: item.name,
        quantitySold: 0,
        revenue: 0,
      };
      existing.quantitySold += qty;
      existing.revenue = roundCurrency(existing.revenue + lineTotal);
      productMap.set(key, existing);
    }
  }
  const productSalesSeries = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue);

  // 4. Payment Method Report (Paid revenue + full status breakdown)
  const methods = ['Cash', 'UPI', 'Credit / Debit Card', 'Bank Transfer'];
  const methodMap = new Map(
    methods.map((m) => [
      m,
      { method: m, revenue: 0, paidCount: 0, pendingCount: 0, failedCount: 0 },
    ])
  );

  for (const txn of filteredTransactions) {
    const bucket = methodMap.get(txn.paymentMethod) || {
      method: txn.paymentMethod,
      revenue: 0,
      paidCount: 0,
      pendingCount: 0,
      failedCount: 0,
    };
    if (txn.status === 'Paid') {
      bucket.revenue = roundCurrency(bucket.revenue + Number(txn.amount || 0));
      bucket.paidCount += 1;
    } else if (txn.status === 'Pending') {
      bucket.pendingCount += 1;
    } else if (txn.status === 'Failed') {
      bucket.failedCount += 1;
    }
    methodMap.set(txn.paymentMethod, bucket);
  }
  const paymentMethodReport = Array.from(methodMap.values());
  const paymentMethodChartData = paymentMethodReport.filter((m) => m.revenue > 0);

  // 5. Order Type Distribution & Sales Comparison (Restaurant / Café / Hotel)
  const orderTypes = ['Restaurant', 'Café', 'Hotel'];
  const orderTypeMap = new Map(
    orderTypes.map((ot) => [
      ot,
      { orderType: ot, paidRevenue: 0, pendingAmount: 0, failedAmount: 0, paidCount: 0, totalCount: 0 },
    ])
  );

  for (const inv of filteredInvoices) {
    const key = orderTypeMap.has(inv.orderType) ? inv.orderType : 'Restaurant';
    const entry = orderTypeMap.get(key);
    const amt = Number(inv.grandTotal || 0);
    entry.totalCount += 1;
    if (inv.paymentStatus === 'Paid') {
      entry.paidRevenue = roundCurrency(entry.paidRevenue + amt);
      entry.paidCount += 1;
    } else if (inv.paymentStatus === 'Pending') {
      entry.pendingAmount = roundCurrency(entry.pendingAmount + amt);
    } else if (inv.paymentStatus === 'Failed') {
      entry.failedAmount = roundCurrency(entry.failedAmount + amt);
    }
  }
  const orderTypeReport = Array.from(orderTypeMap.values());
  const orderTypeChartData = orderTypeReport.filter((o) => o.paidRevenue > 0);

  // 6. Weekly & Yearly summary buckets from Paid transactions
  const weeklyMap = new Map();
  const yearlyMap = new Map();

  for (const txn of paidTransactions) {
    const d = new Date(txn.transactionDate);
    if (Number.isNaN(d.getTime())) continue;

    // Week start (Monday)
    const day = d.getDay();
    const monday = new Date(d);
    monday.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
    const weekKey = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(monday.getDate()).padStart(2, '0')}`;
    const weekLabel = `Wk of ${new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
    }).format(monday)}`;
    const wk = weeklyMap.get(weekKey) || { key: weekKey, label: weekLabel, revenue: 0, count: 0 };
    wk.revenue = roundCurrency(wk.revenue + Number(txn.amount || 0));
    wk.count += 1;
    weeklyMap.set(weekKey, wk);

    // Year bucket
    const yrKey = String(d.getFullYear());
    const yr = yearlyMap.get(yrKey) || { key: yrKey, label: yrKey, revenue: 0, count: 0 };
    yr.revenue = roundCurrency(yr.revenue + Number(txn.amount || 0));
    yr.count += 1;
    yearlyMap.set(yrKey, yr);
  }

  return {
    summary: {
      totalSalesCount,
      totalRevenue,
      todayRevenue,
      weeklyRevenue,
      monthlyRevenue,
      totalTransactionsCount,
      averageOrderValue,
      paidCount: paidTransactions.length,
      pendingCount: pendingTransactions.length,
      failedCount: failedTransactions.length,
      pendingAmount: roundCurrency(
        pendingTransactions.reduce((s, t) => s + Number(t.amount || 0), 0)
      ),
      failedAmount: roundCurrency(
        failedTransactions.reduce((s, t) => s + Number(t.amount || 0), 0)
      ),
    },
    dailySalesSeries,
    monthlyBuckets,
    weeklySalesSeries: Array.from(weeklyMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    yearlySalesSeries: Array.from(yearlyMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    productSalesSeries,
    paymentMethodReport,
    paymentMethodChartData,
    orderTypeReport,
    orderTypeChartData,
    paidInvoices,
    filteredInvoices,
    filteredTransactions,
  };
}
