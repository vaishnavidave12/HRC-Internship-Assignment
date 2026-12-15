import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { HRCProvider } from './context/HRCContext';
import { DashboardPage } from './pages/DashboardPage';
import { OperationsPage } from './pages/OperationsPage';

function ModulePending({ name }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
      <h2 className="text-base font-semibold text-slate-900">{name}</h2>
      <p className="mt-1 text-sm text-slate-500">Module scaffold ready for implementation.</p>
    </div>
  );
}

export default function App() {
  return (
    <HRCProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/operations" element={<OperationsPage />} />
            <Route path="/billing" element={<ModulePending name="Billing & Checkout" />} />
            <Route path="/invoices" element={<ModulePending name="Invoice History" />} />
            <Route path="/transactions" element={<ModulePending name="Transaction History" />} />
            <Route path="/inventory" element={<ModulePending name="Inventory Dashboard" />} />
            <Route path="/reports" element={<ModulePending name="Sales & Revenue Reports" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </HRCProvider>
  );
}
