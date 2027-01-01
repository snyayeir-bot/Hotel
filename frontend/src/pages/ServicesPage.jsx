import { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Utensils, Coffee, Shirt, Sparkles, Car, Package } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatUSD } from '../utils/format';

const CAT_ICONS = {
  food: Utensils,
  beverage: Coffee,
  laundry: Shirt,
  spa: Sparkles,
  transport: Car,
  other: Package,
};

export default function ServicesPage() {
  const { lang, t } = useLanguage();
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('admin', 'manager');

  const [services, setServices] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name_en: '',
    name_km: '',
    category: 'food',
    description: '',
    price_usd: '',
  });

  const load = async () => {
    try {
      const res = await api.get('/services');
      setServices(res.data.services || []);
    } catch {
      toast.error('Failed to load services');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name_en: '', name_km: '', category: 'food', description: '', price_usd: '' });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name_en: s.name_en,
      name_km: s.name_km,
      category: s.category,
      description: s.description || '',
      price_usd: s.price_usd,
    });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/services/${editing.id}`, form);
        toast.success('Service updated');
      } else {
        await api.post('/services', form);
        toast.success('Service created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving service');
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this service?')) return;
    await api.delete(`/services/${id}`);
    toast.success('Service deleted');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.services}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'អាហារ ភេសជ្ជៈ បោកអ៊ុត ម៉ាស្សា និងដឹកជញ្ជូន' : 'Food, beverage, laundry, spa & airport transfer catalog'}
          </p>
        </div>
        {canManage && (
          <button onClick={openCreate} className="btn-primary self-start sm:self-auto">
            <Plus className="w-4 h-4" />
            {lang === 'km' ? 'បន្ថែមសេវាកម្ម' : 'Add Service'}
          </button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {services.map((s) => {
          const Icon = CAT_ICONS[s.category] || Package;
          return (
            <div key={s.id} className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      {lang === 'km' ? s.name_km : s.name_en}
                    </h3>
                    <p className="text-xs text-slate-400 capitalize">{s.category}</p>
                    {s.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{s.description}</p>
                    )}
                  </div>
                </div>
                <span className="font-extrabold text-amber-600 dark:text-amber-400 text-lg">
                  {formatUSD(s.price_usd)}
                </span>
              </div>
              {canManage && (
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => openEdit(s)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => remove(s.id)}
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Service' : 'Add Service'}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Name (EN)</label>
              <input
                className="input"
                required
                value={form.name_en}
                onChange={(e) => setForm({ ...form, name_en: e.target.value })}
              />
            </div>
            <div>
              <label className="label">ឈ្មោះ (ខ្មែរ)</label>
              <input
                className="input"
                required
                value={form.name_km}
                onChange={(e) => setForm({ ...form, name_km: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {['food', 'beverage', 'laundry', 'spa', 'transport', 'other'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Price (USD)</label>
              <input
                type="number"
                step="0.01"
                className="input"
                required
                value={form.price_usd}
                onChange={(e) => setForm({ ...form, price_usd: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
