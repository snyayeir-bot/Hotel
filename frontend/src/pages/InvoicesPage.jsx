import { useEffect, useState } from 'react';
import { Printer, CreditCard, Search, ReceiptText } from 'lucide-react';
import api from '../api/client';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatUSD, formatKHR, formatDate } from '../utils/format';

export default function InvoicesPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [invoices, setInvoices] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [detail, setDetail] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    currency: 'USD',
    payment_method: 'cash',
    reference_number: '',
    notes: '',
  });

  const load = async () => {
    try {
      const res = await api.get('/invoices', {
        params: { status: statusFilter || undefined, search: search || undefined },
      });
      setInvoices(res.data.invoices || []);
    } catch {
      toast.error('Failed to load invoices');
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/invoices/${id}`);
      setDetail(res.data);
    } catch {
      toast.error('Failed to load invoice detail');
    }
  };

  const openPay = (inv) => {
    const due = Math.max(0, Number(inv.total_usd) - Number(inv.paid_usd));
    setPayForm({
      amount: due.toFixed(2),
      currency: 'USD',
      payment_method: 'cash',
      reference_number: '',
      notes: '',
    });
    setPayModal(inv);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/invoices/${payModal.id}/payments`, payForm);
      toast.success(lang === 'km' ? 'បានកត់ត្រាការបង់ប្រាក់ជោគជ័យ' : 'Payment recorded');
      setPayModal(null);
      load();
      if (detail?.invoice?.id === payModal.id) openDetail(payModal.id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed');
    }
  };

  const filtered = invoices.filter((i) =>
    !search
      ? true
      : i.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
        i.guest_name.toLowerCase().includes(search.toLowerCase()) ||
        i.room_number.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.invoices}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'វិក្កយបត្រ ការបង់ប្រាក់ USD/KHR និងបោះពុម្ព' : 'Multi-currency USD & KHR billing with printable receipts'}
          </p>
        </div>
        <div className="flex gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              className="input pl-9 !py-2 w-52"
              placeholder={t.common.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input !py-2 w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">{t.common.all}</option>
            {['unpaid', 'partial', 'paid', 'void'].map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 dark:bg-slate-800/40 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 text-left">Invoice</th>
                <th className="px-5 py-3.5 text-left">{t.common.guest}</th>
                <th className="px-5 py-3.5 text-left">{t.common.room}</th>
                <th className="px-5 py-3.5 text-right">Total (USD / KHR)</th>
                <th className="px-5 py-3.5 text-right">Paid</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5">
                    <p className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                      {inv.invoice_number}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDate(inv.issued_at)}</p>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                    {inv.guest_name}
                  </td>
                  <td className="px-5 py-3.5">#{inv.room_number}</td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="font-bold text-slate-900 dark:text-white">{formatUSD(inv.total_usd)}</p>
                    <p className="text-[11px] text-slate-400">{formatKHR(inv.total_khr)}</p>
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatUSD(inv.paid_usd)}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <Badge status={inv.status} />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      {inv.status !== 'paid' && inv.status !== 'void' && (
                        <button
                          onClick={() => openPay(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Pay
                        </button>
                      )}
                      <button
                        onClick={() => openDetail(inv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                      >
                        <ReceiptText className="w-3.5 h-3.5" /> View
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={lang === 'km' ? 'កត់ត្រាការបង់ប្រាក់' : 'Record Payment'}
        subtitle={
          payModal
            ? `${payModal.invoice_number} • Due: ${formatUSD(Math.max(0, payModal.total_usd - payModal.paid_usd))}`
            : ''
        }
      >
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Currency</label>
              <select
                className="input"
                value={payForm.currency}
                onChange={(e) => {
                  const nextCur = e.target.value;
                  const dueUsd = Math.max(0, Number(payModal.total_usd) - Number(payModal.paid_usd));
                  const rate = Number(payModal.exchange_rate || 4100);
                  setPayForm({
                    ...payForm,
                    currency: nextCur,
                    amount: nextCur === 'KHR' ? Math.round(dueUsd * rate) : dueUsd.toFixed(2),
                  });
                }}
              >
                <option value="USD">USD ($)</option>
                <option value="KHR">KHR (៛)</option>
              </select>
            </div>
            <div>
              <label className="label">Amount</label>
              <input
                type="number"
                step={payForm.currency === 'KHR' ? '100' : '0.01'}
                className="input"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Method</label>
              <select
                className="input"
                value={payForm.payment_method}
                onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="aba_khqr">ABA KHQR</option>
                <option value="credit_card">Credit Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Reference #</label>
              <input
                className="input"
                placeholder="Optional"
                value={payForm.reference_number}
                onChange={(e) => setPayForm({ ...payForm, reference_number: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(null)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Invoice Receipt Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white text-slate-900 shadow-2xl print-only p-8">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  {detail.settings?.hotel_name_en || 'Angkor Grand Hotel'}
                </h2>
                <p className="text-sm font-semibold text-amber-600">
                  {detail.settings?.hotel_name_km || 'សណ្ឋាគារ អង្គរ ហ្គ្រេន'}
                </p>
                <p className="text-xs text-slate-500 mt-1">{detail.settings?.address_en}</p>
                <p className="text-xs text-slate-500">
                  {detail.settings?.phone} • {detail.settings?.email}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-slate-400">INVOICE</p>
                <p className="font-mono font-bold text-lg text-slate-900">
                  {detail.invoice.invoice_number}
                </p>
                <p className="text-xs text-slate-500">{formatDate(detail.invoice.issued_at)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 py-5 text-sm border-b border-slate-200">
              <div>
                <p className="text-xs uppercase font-bold text-slate-400 mb-1">Bill To</p>
                <p className="font-bold">{detail.invoice.guest_name}</p>
                <p className="text-xs text-slate-600">{detail.invoice.guest_phone}</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold text-slate-400 mb-1">Stay Details</p>
                <p className="font-bold">
                  Room #{detail.invoice.room_number} ({detail.invoice.room_type_en})
                </p>
                <p className="text-xs text-slate-600">
                  {formatDate(detail.invoice.check_in_date)} → {formatDate(detail.invoice.check_out_date)} ({detail.invoice.total_nights} nights)
                </p>
              </div>
            </div>

            <table className="w-full text-sm my-5">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <th className="py-2 text-left">Description</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 font-medium">
                    Room #{detail.invoice.room_number} — {detail.invoice.room_type_en}
                  </td>
                  <td className="py-2.5 text-center">{detail.invoice.total_nights}</td>
                  <td className="py-2.5 text-right">{formatUSD(detail.invoice.nightly_rate_usd)}</td>
                  <td className="py-2.5 text-right font-semibold">
                    {formatUSD(detail.invoice.subtotal_room_usd)}
                  </td>
                </tr>
                {detail.services.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5">
                      {s.service_name_en} <span className="text-xs text-slate-400">({s.service_name_km})</span>
                    </td>
                    <td className="py-2.5 text-center">{s.quantity}</td>
                    <td className="py-2.5 text-right">{formatUSD(s.unit_price_usd)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatUSD(s.total_price_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span>-{formatUSD(detail.invoice.discount_usd)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax ({detail.invoice.tax_rate}%)</span>
                <span>{formatUSD(detail.invoice.tax_amount_usd)}</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold pt-2 border-t border-slate-200">
                <span>Total (USD)</span>
                <span className="text-amber-600">{formatUSD(detail.invoice.total_usd)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-700">
                <span>Total (KHR @ {Number(detail.invoice.exchange_rate).toLocaleString()})</span>
                <span>{formatKHR(detail.invoice.total_khr)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold pt-2">
                <span>Paid</span>
                <span>{formatUSD(detail.invoice.paid_usd)}</span>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              {detail.settings?.receipt_footer_km || detail.settings?.receipt_footer_en}
            </p>

            <div className="mt-6 flex justify-end gap-2 no-print">
              <button onClick={() => setDetail(null)} className="btn-secondary !bg-slate-100 !text-slate-800">
                {t.common.close}
              </button>
              <button onClick={() => window.print()} className="btn-primary">
                <Printer className="w-4 h-4" />
                {t.common.print}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
