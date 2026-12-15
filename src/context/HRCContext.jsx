import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createInvoiceWithPayment,
  processExistingInvoicePayment,
} from '../services/billingService';
import {
  addInventoryProduct,
  recordStockAdjustment,
  restoreArchivedProduct,
  safeDeleteOrArchiveProduct,
  updateInventoryProduct,
} from '../services/inventoryService';
import {
  generateId,
  loadPortalState,
  resetPortalState,
  savePortalState,
} from '../services/storageService';

const HRCContext = createContext(null);

export function HRCProvider({ children }) {
  const [state, setState] = useState(() => loadPortalState());
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    savePortalState(state);
  }, [state]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type, message) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const createOpenOrder = useCallback(
    ({ customerId, sourceType, sourceId, sourceLabel, items }) => {
      if (!customerId || !items?.length) {
        return { error: 'Customer and at least one item are required to open an order.' };
      }
      const orderNum = `ORD-${Math.floor(5100 + Math.random() * 4800)}`;
      const newOrder = {
        id: generateId('ORD'),
        orderNumber: orderNum,
        sourceType,
        sourceId,
        sourceLabel,
        customerId,
        status: 'Open',
        createdAt: new Date().toISOString(),
        items,
      };
      setState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        tables:
          sourceType === 'Table' || sourceType === 'Cafe'
            ? prev.tables.map((t) => (t.id === sourceId ? { ...t, status: 'Occupied' } : t))
            : prev.tables,
      }));
      notify('success', `Order ${orderNum} created for ${sourceLabel}.`);
      return { order: newOrder };
    },
    [notify]
  );

  const createInvoiceAndPay = useCallback(
    (draft) => {
      const result = createInvoiceWithPayment(state, draft);
      if (result.error) {
        notify('error', result.error);
        return result;
      }
      setState(result.nextState);
      if (result.transaction.status === 'Paid') {
        notify('success', `Invoice ${result.invoice.invoiceNumber} generated & paid.`);
      } else if (result.transaction.status === 'Pending') {
        notify('warning', `Invoice ${result.invoice.invoiceNumber} saved with Pending payment.`);
      } else {
        notify('error', `Payment failed for ${result.invoice.invoiceNumber}. Transaction logged.`);
      }
      return result;
    },
    [state, notify]
  );

  const retryOrSettleInvoice = useCallback(
    (payload) => {
      const result = processExistingInvoicePayment(state, payload);
      if (result.error) {
        notify('error', result.error);
        return result;
      }
      setState(result.nextState);
      if (result.transaction.status === 'Paid') {
        notify('success', `Payment confirmed for ${result.invoice.invoiceNumber}.`);
      } else if (result.transaction.status === 'Pending') {
        notify('warning', `Payment marked Pending for ${result.invoice.invoiceNumber}.`);
      } else {
        notify('error', `Payment attempt failed for ${result.invoice.invoiceNumber}.`);
      }
      return result;
    },
    [state, notify]
  );

  const addProduct = useCallback(
    (form) => {
      const result = addInventoryProduct(state, form);
      setState(result.nextState);
      notify('success', `Added "${result.product.name}" (${result.product.sku}) to inventory.`);
      return result;
    },
    [state, notify]
  );

  const updateProduct = useCallback(
    (productId, form) => {
      const result = updateInventoryProduct(state, productId, form);
      if (result.error) {
        notify('error', result.error);
        return result;
      }
      setState(result.nextState);
      notify('success', `Updated "${result.product.name}" inventory details.`);
      return result;
    },
    [state, notify]
  );

  const adjustStock = useCallback(
    (payload) => {
      const result = recordStockAdjustment(state, payload);
      if (result.error) {
        notify('error', result.error);
        return result;
      }
      setState(result.nextState);
      notify('success', `Stock updated for "${result.product.name}" (${result.movement.type}).`);
      return result;
    },
    [state, notify]
  );

  const deleteOrArchiveProduct = useCallback(
    (productId) => {
      const result = safeDeleteOrArchiveProduct(state, productId);
      if (result.error) {
        notify('error', result.error);
        return result;
      }
      setState(result.nextState);
      if (result.action === 'archived') {
        notify(
          'warning',
          `"${result.productName}" is referenced in historical records and was safely archived.`
        );
      } else {
        notify('success', `"${result.productName}" was permanently removed from inventory.`);
      }
      return result;
    },
    [state, notify]
  );

  const restoreProduct = useCallback(
    (productId) => {
      setState((prev) => restoreArchivedProduct(prev, productId));
      notify('success', 'Product restored to active inventory.');
    },
    [notify]
  );

  const updateDefaultTaxRate = useCallback(
    (rate) => {
      const parsed = Math.max(0, Math.min(100, Number(rate) || 0));
      setState((prev) => ({
        ...prev,
        businessInfo: { ...prev.businessInfo, defaultTaxRate: parsed },
      }));
      notify('success', `Default tax rate saved as ${parsed}%.`);
    },
    [notify]
  );

  const resetAllDemoData = useCallback(() => {
    const fresh = resetPortalState();
    setState(fresh);
    notify('success', 'Portal data reset to default HRC seed records.');
  }, [notify]);

  return (
    <HRCContext.Provider
      value={{
        state,
        toasts,
        dismissToast,
        notify,
        createOpenOrder,
        createInvoiceAndPay,
        retryOrSettleInvoice,
        addProduct,
        updateProduct,
        adjustStock,
        deleteOrArchiveProduct,
        restoreProduct,
        updateDefaultTaxRate,
        resetAllDemoData,
      }}
    >
      {children}
    </HRCContext.Provider>
  );
}

export function useHRC() {
  const ctx = useContext(HRCContext);
  if (!ctx) {
    throw new Error('useHRC must be used inside an HRCProvider');
  }
  return ctx;
}
