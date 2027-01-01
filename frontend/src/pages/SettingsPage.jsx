import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState({
    hotel_name_en: '',
    hotel_name_km: '',
    address_en: '',
    address_km: '',
    phone: '',
    email: '',
    tax_rate: 10,
    usd_to_khr_rate: 4100,
    receipt_footer_en: '',
    receipt_footer_km: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings').then((res) => {
      if (res.data.settings) setForm((prev) => ({ ...prev, ...res.data.settings }));
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', form);
      toast.success(lang === 'km' ? 'រក្សាទុកការកំណត់ជោគជ័យ' : 'Settings saved');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t.nav.settings}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {lang === 'km' ? 'ព័ត៌មានសណ្ឋាគារ ពន្ធ និងអត្រាប្តូរប្រាក់ USD/KHR' : 'Hotel profile, VAT tax rate & USD-to-KHR exchange rate'}
        </p>
      </div>

      <form onSubmit={save} className="card p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Hotel Name (EN)</label>
            <input
              className="input"
              value={form.hotel_name_en || ''}
              onChange={(e) => setForm({ ...form, hotel_name_en: e.target.value })}
            />
          </div>
          <div>
            <label className="label">ឈ្មោះសណ្ឋាគារ (ខ្មែរ)</label>
            <input
              className="input"
              value={form.hotel_name_km || ''}
              onChange={(e) => setForm({ ...form, hotel_name_km: e.target.value })}
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Phone</label>
            <input
              className="input"
              value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Tax Rate (VAT %)</label>
            <input
              type="number"
              step="0.01"
              className="input"
              value={form.tax_rate ?? 0}
              onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Exchange Rate (1 USD = ? KHR)</label>
            <input
              type="number"
              step="10"
              className="input"
              value={form.usd_to_khr_rate ?? 4100}
              onChange={(e) => setForm({ ...form, usd_to_khr_rate: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label">Address (EN)</label>
          <input
            className="input"
            value={form.address_en || ''}
            onChange={(e) => setForm({ ...form, address_en: e.target.value })}
          />
        </div>
        <div>
          <label className="label">អាសយដ្ឋាន (ខ្មែរ)</label>
          <input
            className="input"
            value={form.address_km || ''}
            onChange={(e) => setForm({ ...form, address_km: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Receipt Footer (KM)</label>
          <input
            className="input"
            value={form.receipt_footer_km || ''}
            onChange={(e) => setForm({ ...form, receipt_footer_km: e.target.value })}
          />
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {t.common.save}
          </button>
        </div>
      </form>
    </div>
  );
}
