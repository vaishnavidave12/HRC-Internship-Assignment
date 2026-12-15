import { useState } from 'react';
import {
  Banknote,
  Building,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Smartphone,
  WalletCards,
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

const METHODS = [
  { id: 'Cash', label: 'Cash', desc: 'Front desk / counter cash', icon: Banknote },
  { id: 'UPI', label: 'UPI', desc: 'QR / Instant UPI simulation', icon: Smartphone },
  { id: 'Credit Card', label: 'Credit Card', desc: 'POS terminal simulation', icon: CreditCard },
  { id: 'Debit Card', label: 'Debit Card', desc: 'POS debit simulation', icon: WalletCards },
  { id: 'Net Banking', label: 'Net Banking', desc: 'Bank transfer simulation', icon: Building },
];

export function PaymentMethodPanel({
  payableAmount,
  selectedMethod,
  onSelectMethod,
  simulatedOutcome,
  onChangeSimulatedOutcome,
  onSubmitPayment,
  isPaid = false,
  submitLabel = 'Process Payment & Generate Invoice',
  disabled = false,
}) {
  const [processing, setProcessing] = useState(false);

  const handlePay = () => {
    if (isPaid || disabled || processing) return;
    setProcessing(true);
    window.setTimeout(() => {
      setProcessing(false);
      onSubmitPayment();
    }, 350);
  };

  return (
    <div className="space-y-4">
      {/* Payable Amount Banner */}
      <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3.5">
        <div>
          <p className="text-xs font-medium text-indigo-700">Total Payable Amount</p>
          <p className="text-xs text-indigo-600/80">
            Selected Method: <span className="font-semibold">{selectedMethod}</span>
          </p>
        </div>
        <p className="text-2xl font-bold tracking-tight text-indigo-950 tabular-nums">
          {formatCurrency(payableAmount)}
        </p>
      </div>

      {/* Payment Methods Grid */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Select Payment Method
        </label>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const active = selectedMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={isPaid || processing}
                onClick={() => onSelectMethod(m.id)}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                } ${isPaid ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                  <p className="truncate text-[11px] text-slate-500">{m.desc}</p>
                </div>
                {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulation Outcome Selector (Testing Paid / Pending / Failed states safely) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-800">Simulated Gateway Result</p>
            <p className="text-[11px] text-slate-500">
              Choose outcome to test Paid, Pending, or Failed transaction flows
            </p>
          </div>
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
            {['Paid', 'Pending', 'Failed'].map((status) => (
              <button
                key={status}
                type="button"
                disabled={isPaid || processing}
                onClick={() => onChangeSimulatedOutcome(status)}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  simulatedOutcome === status
                    ? status === 'Paid'
                      ? 'bg-emerald-600 text-white'
                      : status === 'Pending'
                        ? 'bg-amber-500 text-white'
                        : 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-[11px] text-slate-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          Simulated POS mode: No real card numbers, CVVs, UPI PINs, or banking credentials are
          collected or stored.
        </span>
      </div>

      {/* Submit Action */}
      {isPaid ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-semibold text-emerald-800">
          This invoice is already Paid. Duplicate payments are blocked.
        </div>
      ) : (
        <button
          type="button"
          onClick={handlePay}
          disabled={disabled || processing}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {processing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing {selectedMethod} Payment...
            </>
          ) : (
            submitLabel
          )}
        </button>
      )}
    </div>
  );
}
