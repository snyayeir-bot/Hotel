import { useEffect, useState } from 'react';
import { Plus, Search, Eye, Edit3, Phone, Mail, Globe } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatUSD } from '../utils/format';

export default function GuestsPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [guests, setGuests] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    gender: 'male',
    phone: '',
    email: '',
    nationality: 'Cambodian',
    id_type: 'national_id',
    id_number: '',
    address: '',
  });

  const load = async () => {
    try {
      const res = await api.get('/guests', { params: { search: search || undefined } });
      setGuests(res.data.guests || []);
    } catch (err) {
      toast.error('Failed to load guests');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      full_name: '',
      gender: 'male',
      phone: '',
      email: '',
      nationality: 'Cambodian',
      id_type: 'national_id',
      id_number: '',
      address: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({
      full_name: g.full_name,
      gender: g.gender || 'male',
      phone: g.phone,
      email: g.email || '',
      nationality: g.nationality || 'Cambodian',
      id_type: g.id_type || 'national_id',
      id_number: g.id_number || '',
      address: g.address || '',
    });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/guests/${editing.id}`, form);
        toast.success(lang === 'km' ? 'កែប្រែព័ត៌មានភ្ញៀវជោគជ័យ' : 'Guest updated');
      } else {
        await api.post('/guests', form);
        toast.success(lang === 'km' ? 'បន្ថែមភ្ញៀវជោគជ័យ' : 'Guest added');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving guest');
    }
  };

  const viewHistory = async (id) => {
    try {
      const res = await api.get(`/guests/${id}`);
      setHistoryData(res.data);
    } catch (err) {
      toast.error('Failed to load stay history');
    }
  };

  const filtered = guests.filter((g) =>
    !search
      ? true
      : g.full_name.toLowerCase().includes(search.toLowerCase()) ||
        g.phone.includes(search) ||
        (g.id_number || '').includes(search)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.guests}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'បញ្ជីព័ត៌មានភ្ញៀវ និងប្រវត្តិស្នាក់នៅ' : 'Guest directory & complete stay history'}
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          {lang === 'km' ? 'បន្ថែមភ្ញៀវ' : 'Add Guest'}
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          className="input pl-10"
          placeholder={t.common.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((g) => (
          <div key={g.id} className="card p-5 space-y-4 hover:shadow-lg transition">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-extrabold flex items-center justify-center shrink-0">
                  {g.full_name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-white truncate">{g.full_name}</h3>
                  <p className="text-xs text-slate-400">
                    {g.total_stays} stays • {g.id_type}
                  </p>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => viewHistory(g.id)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  title="History"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openEdit(g)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  title="Edit"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-slate-400" /> {g.phone}
              </p>
              {g.email && (
                <p className="flex items-center gap-2 truncate">
                  <Mail className="w-3.5 h-3.5 text-slate-400" /> {g.email}
                </p>
              )}
              <p className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-slate-400" /> {g.nationality || '—'}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? (lang === 'km' ? 'កែប្រែព័ត៌មានភ្ញៀវ' : 'Edit Guest') : lang === 'km' ? 'បន្ថែមភ្ញៀវថ្មី' : 'Add New Guest'}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">{t.auth.fullName}</label>
              <input
                className="input"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">{t.auth.phone}</label>
              <input
                className="input"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">{t.auth.email}</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Nationality</label>
              <input
                className="input"
                value={form.nationality}
                onChange={(e) => setForm({ ...form, nationality: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">ID Type</label>
              <select
                className="input"
                value={form.id_type}
                onChange={(e) => setForm({ ...form, id_type: e.target.value })}
              >
                <option value="national_id">National ID</option>
                <option value="passport">Passport</option>
                <option value="driver_license">Driver License</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">ID Number</label>
              <input
                className="input"
                value={form.id_number}
                onChange={(e) => setForm({ ...form, id_number: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Address</label>
            <input
              className="input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stay History Modal */}
      <Modal
        open={Boolean(historyData)}
        onClose={() => setHistoryData(null)}
        size="lg"
        title={historyData?.guest?.full_name || 'Guest History'}
        subtitle={historyData?.guest?.phone}
      >
        <div className="space-y-3">
          {(historyData?.stays || []).map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Room #{s.room_number} — {lang === 'km' ? s.room_type_km : s.room_type_en}
                </p>
                <p className="text-xs text-slate-500">
                  {s.booking_code} • {formatDate(s.check_in_date)} → {formatDate(s.check_out_date)} ({s.total_nights} nights)
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-amber-600">{formatUSD(s.total_usd || s.nightly_rate_usd * s.total_nights)}</span>
                <Badge status={s.status} />
              </div>
            </div>
          ))}
          {!historyData?.stays?.length && (
            <p className="text-center text-sm text-slate-400 py-8">{t.dashboard.noData}</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
