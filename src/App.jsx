import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { HRCProvider } from './context/HRCContext';
import { BillingPage } from './pages/BillingPage';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { InvoiceDetailsPage } from './pages/InvoiceDetailsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { OperationsPage } from './pages/OperationsPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransactionsPage } from './pages/TransactionsPage';

const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;

export default function App() {
  return (
    <HRCProvider>
      <Router>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/operations" element={<OperationsPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/billing/create" element={<BillingPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/:id" element={<InvoiceDetailsPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/inventory" element={<InventoryPage key="catalog" initialMode="catalog" />} />
            <Route path="/inventory/add" element={<InventoryPage key="add" initialMode="add" />} />
            <Route path="/inventory/edit/:id" element={<InventoryPage key="edit" initialMode="edit" />} />
            <Route path="/inventory/alerts" element={<InventoryPage key="alerts" initialMode="alerts" />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/reports/analytics" element={<ReportsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
    </HRCProvider>
  );
}
