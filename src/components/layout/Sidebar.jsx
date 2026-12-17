import { NavLink } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Package,
  PackagePlus,
  Receipt,
  X,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'HRC Operations',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/operations', label: 'Tables, Rooms & Orders', icon: ClipboardList },
    ],
  },
  {
    label: 'Billing & Finance',
    items: [
      { to: '/billing', label: 'Billing & Create Invoice', icon: Receipt, end: true },
      { to: '/invoices', label: 'Invoice History', icon: FileText },
      { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Inventory & Stock',
    items: [
      { to: '/inventory', label: 'Inventory Dashboard', icon: Package, end: true },
      { to: '/inventory/add', label: 'Add Stock', icon: PackagePlus },
      { to: '/inventory/alerts', label: 'Low Stock Alerts', icon: AlertTriangle },
    ],
  },
  {
    label: 'Sales & Reports',
    items: [
      { to: '/reports', label: 'Sales & Revenue Reports', icon: BarChart3, end: true },
    ],
  },
];

export function Sidebar({ isOpen, onClose, businessName }) {
  return (
    <>
      {isOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">HRC Portal</p>
              <p className="truncate text-[11px] text-slate-500">
                {businessName || 'Hospitality Suite'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5">
            <p className="text-xs font-medium text-slate-700">Front Desk &amp; POS</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Prototype mode · Local persistence
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
