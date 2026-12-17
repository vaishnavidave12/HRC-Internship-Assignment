import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { PaymentMethodPanel } from '../components/billing/PaymentMethodPanel';
import { PrintableInvoice } from '../components/billing/PrintableInvoice';
import { EmptyState } from '../components/common/EmptyState';
import { useHRC } from '../context/HRCContext';

export function InvoiceDetailsPage() {
  const { id } = useParams();
  const { state, retryOrSettleInvoice } = useHRC();

  const invoice = useMemo(
    () =>
      state.invoices.find((inv) => inv.id === id || inv.invoiceNumber === id) || null,
    [state.invoices, id]
  );

  const [paymentMethod, setPaymentMethod] = useState(
    () => invoice?.paymentMethod || 'UPI'
  );
  const [simulatedOutcome, setSimulatedOutcome] = useState('Paid');

  if (!invoice) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <EmptyState
          icon={FileText}
          title="Invoice not found"
          description="The requested invoice record could not be located."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                to="/invoices"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Invoice History
              </Link>
              <Link
                to="/billing"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
              >
                Back to Billing
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const handleSettle = () => {
    retryOrSettleInvoice({
      invoiceId: invoice.id,
      paymentMethod,
      simulatedStatus: simulatedOutcome,
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            to="/invoices"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Invoice History
          </Link>
          <Link
            to="/billing"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to Billing
          </Link>
        </div>
        <Link
          to={`/transactions?invoice=${encodeURIComponent(invoice.invoiceNumber)}`}
          className="text-xs font-medium text-indigo-600 hover:underline"
        >
          View Linked Transactions →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className={invoice.paymentStatus === 'Paid' ? 'xl:col-span-12' : 'xl:col-span-8'}>
          <PrintableInvoice
            invoice={invoice}
            businessInfo={state.businessInfo}
            transactions={state.transactions}
            showBackToBilling
          />
        </div>

        {invoice.paymentStatus !== 'Paid' && (
          <div className="no-print xl:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Complete Pending / Failed Payment
              </h3>
              <PaymentMethodPanel
                payableAmount={invoice.grandTotal}
                selectedMethod={paymentMethod}
                onSelectMethod={setPaymentMethod}
                simulatedOutcome={simulatedOutcome}
                onChangeSimulatedOutcome={setSimulatedOutcome}
                onSubmitPayment={handleSettle}
                isPaid={invoice.paymentStatus === 'Paid'}
                submitLabel="Settle Invoice Payment"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
