import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CalendarDays,
  List,
  LogIn,
  LogOut,
  XCircle,
  ConciergeBell,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api from '../api/client';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatUSD } from '../utils/format';

export default function BookingsPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();

  const [view, setView] = useState('list');
  const [bookings, setBookings] = useState([]);
  const [guests, setGuests] = useState([]);
  const [services, setServices] = useState([]);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    guest_id: '',
    room_id: '',
    check_in_date: today,
    check_out_date: tomorrow,
    adults: 1,
    children: 0,
    special_requests: '',
  });

  const [svcModal, setSvcModal] = useState(null);
  const [svcForm, setSvcForm] = useState({ service_id: '', quantity: 1, notes: '' });

  const load = async () => {
    try {
      const [bRes, gRes, sRes] = await Promise.all([
        api.get('/bookings', { params: { status: statusFilter || undefined, search: search || undefined } }),
        api.get('/guests'),
        api.get('/services'),
      ]);
      setBookings(bRes.data.bookings || []);
      setGuests(gRes.data.guests || []);
      setServices(sRes.data.services || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load bookings');
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  useEffect(() => {
    if (!createOpen || !form.check_in_date || !form.check_out_date) return;
    if (form.check_out_date <= form.check_in_date) {
      setAvailableRooms([]);
      return;
    }
    api
      .get('/rooms/available', {
        params: { check_in_date: form.check_in_date, check_out_date: form.check_out_date },
      })
      .then((res) => {
        const list = res.data.rooms || [];
        setAvailableRooms(list);
        if (list.length && !list.find((r) => String(r.id) === String(form.room_id))) {
          setForm((prev) => ({ ...prev, room_id: list[0].id }));
        }
      })
      .catch(() => setAvailableRooms([]));
  }, [createOpen, form.check_in_date, form.check_out_date]);

  const submitBooking = async (e) => {
    e.preventDefault();
    try {
      await api.post('/bookings', form);
      toast.success(lang === 'km' ? 'បង្កើតការកក់ជោគជ័យ' : 'Booking created successfully');
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create booking');
    }
  };

  const action = async (id, type, msg) => {
    try {
      await api.post(`/bookings/${id}/${type}`);
      toast.success(msg);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const submitService = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bookings/${svcModal.id}/services`, svcForm);
      toast.success(lang === 'km' ? 'បានបន្ថែមសេវាកម្ម' : 'Service added to booking');
      setSvcModal(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add service');
    }
  };

  const nights = useMemo(() => {
    if (!form.check_in_date || !form.check_out_date || form.check_out_date <= form.check_in_date) return 0;
    const ms = new Date(form.check_out_date) - new Date(form.check_in_date);
    return Math.round(ms / 86400000);
  }, [form.check_in_date, form.check_out_date]);

  const selectedRoom = availableRooms.find((r) => String(r.id) === String(form.room_id));

  // Calendar grid generation
  const calDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayBookings = bookings.filter(
        (b) => b.status !== 'cancelled' && b.check_in_date <= iso && b.check_out_date > iso
      );
      cells.push({ day: d, iso, dayBookings });
    }
    return cells;
  }, [calMonth, bookings]);

  const filteredBookings = bookings.filter((b) =>
    !search
      ? true
      : b.booking_code.toLowerCase().includes(search.toLowerCase()) ||
        b.guest_name.toLowerCase().includes(search.toLowerCase()) ||
        b.room_number.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.bookings}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'ប្រតិទិនកក់បន្ទប់ ការពារការកក់ជាន់គ្នា និង Check-in / Check-out' : 'Reservations calendar with overlap prevention & check-in/out'}
          </p>
        </div>
        <button
          onClick={() => {
            setForm({
              guest_id: guests[0]?.id || '',
              room_id: '',
              check_in_date: today,
              check_out_date: tomorrow,
              adults: 1,
              children: 0,
              special_requests: '',
            });
            setCreateOpen(true);
          }}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {lang === 'km' ? 'បង្កើតការកក់ថ្មី' : 'New Reservation'}
        </button>
      </div>

      {/* View switch & filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          <button
            onClick={() => setView('list')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              view === 'list' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="w-4 h-4" /> List
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              view === 'calendar' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="w-4 h-4" /> {lang === 'km' ? 'ប្រតិទិន' : 'Calendar'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              className="input pl-9 !py-2 w-56"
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
            {['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'].map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {view === 'list' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-800/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 text-left">Code</th>
                  <th className="px-5 py-3.5 text-left">{t.common.guest}</th>
                  <th className="px-5 py-3.5 text-left">{t.common.room}</th>
                  <th className="px-5 py-3.5 text-left">Dates</th>
                  <th className="px-5 py-3.5 text-right">Total</th>
                  <th className="px-5 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                      {b.booking_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{b.guest_name}</p>
                      <p className="text-xs text-slate-400">{b.guest_phone}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-bold">#{b.room_number}</span>
                      <p className="text-xs text-slate-400">
                        {lang === 'km' ? b.room_type_km : b.room_type_en}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {formatDate(b.check_in_date)} → {formatDate(b.check_out_date)}
                      </p>
                      <p className="text-slate-400">{b.total_nights} nights</p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                      {formatUSD(b.invoice_total_usd || b.nightly_rate_usd * b.total_nights)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge status={b.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {['pending', 'confirmed'].includes(b.status) && (
                          <button
                            onClick={() => action(b.id, 'check-in', 'Checked in!')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                            title="Check-in"
                          >
                            <LogIn className="w-3.5 h-3.5" /> In
                          </button>
                        )}
                        {b.status === 'checked_in' && (
                          <>
                            <button
                              onClick={() => {
                                setSvcForm({ service_id: services[0]?.id || '', quantity: 1, notes: '' });
                                setSvcModal(b);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                              title="Add Service"
                            >
                              <ConciergeBell className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => action(b.id, 'check-out', 'Checked out!')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                              title="Check-out"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Out
                            </button>
                          </>
                        )}
                        {['pending', 'confirmed'].includes(b.status) && (
                          <button
                            onClick={() => action(b.id, 'cancel', 'Booking cancelled')}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            title="Cancel"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {calMonth.toLocaleDateString(lang === 'km' ? 'km-KH' : 'en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                className="btn-secondary !p-2"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                className="btn-secondary !p-2"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {calDays.map((cell, idx) =>
              cell ? (
                <div
                  key={cell.iso}
                  className={`min-h-[96px] p-2 rounded-xl border text-left transition ${
                    cell.iso === today
                      ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-500/10'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <p className={`text-xs font-bold mb-1 ${cell.iso === today ? 'text-amber-600' : 'text-slate-500'}`}>
                    {cell.day}
                  </p>
                  <div className="space-y-1">
                    {cell.dayBookings.slice(0, 3).map((b) => (
                      <div
                        key={b.id}
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-200"
                      >
                        #{b.room_number} {b.guest_name.split(' ')[0]}
                      </div>
                    ))}
                    {cell.dayBookings.length > 3 && (
                      <p className="text-[10px] text-slate-400 font-semibold">
                        +{cell.dayBookings.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>
        </div>
      )}

      {/* New Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={lang === 'km' ? 'បង្កើតការកក់ថ្មី' : 'Create New Reservation'}
        subtitle={lang === 'km' ? 'បង្ហាញតែបន្ទប់ដែលទំនេរមិនជាន់កាលបរិច្ឆេទ' : 'Only non-overlapping available rooms are shown'}
      >
        <form onSubmit={submitBooking} className="space-y-4">
          <div>
            <label className="label">{t.common.guest}</label>
            <select
              className="input"
              required
              value={form.guest_id}
              onChange={(e) => setForm({ ...form, guest_id: e.target.value })}
            >
              <option value="">-- Select Guest --</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.full_name} ({g.phone})
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Check-in</label>
              <input
                type="date"
                className="input"
                required
                value={form.check_in_date}
                onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Check-out</label>
              <input
                type="date"
                className="input"
                required
                value={form.check_out_date}
                onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">
              {t.common.room} ({availableRooms.length} available)
            </label>
            <select
              className="input"
              required
              value={form.room_id}
              onChange={(e) => setForm({ ...form, room_id: e.target.value })}
            >
              {!availableRooms.length && <option value="">No rooms available</option>}
              {availableRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.room_number} — {lang === 'km' ? r.room_type_km : r.room_type_en} ({formatUSD(r.effective_price_usd)}/nt)
                </option>
              ))}
            </select>
          </div>
          {selectedRoom && nights > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 flex items-center justify-between text-sm">
              <span className="text-amber-800 dark:text-amber-200 font-medium">
                {nights} night(s) × {formatUSD(selectedRoom.effective_price_usd)}
              </span>
              <span className="font-extrabold text-amber-700 dark:text-amber-300">
                {formatUSD(nights * Number(selectedRoom.effective_price_usd))}
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Adults</label>
              <input
                type="number"
                min="1"
                className="input"
                value={form.adults}
                onChange={(e) => setForm({ ...form, adults: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Children</label>
              <input
                type="number"
                min="0"
                className="input"
                value={form.children}
                onChange={(e) => setForm({ ...form, children: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">{t.common.notes}</label>
            <input
              className="input"
              value={form.special_requests}
              onChange={(e) => setForm({ ...form, special_requests: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={!availableRooms.length} className="btn-primary">
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Service Modal */}
      <Modal
        open={Boolean(svcModal)}
        onClose={() => setSvcModal(null)}
        title={lang === 'km' ? 'បន្ថែមសេវាបន្ថែម' : 'Add Extra Service'}
        subtitle={svcModal ? `${svcModal.booking_code} — #${svcModal.room_number}` : ''}
      >
        <form onSubmit={submitService} className="space-y-4">
          <div>
            <label className="label">{t.nav.services}</label>
            <select
              className="input"
              required
              value={svcForm.service_id}
              onChange={(e) => setSvcForm({ ...svcForm, service_id: e.target.value })}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'km' ? s.name_km : s.name_en} ({formatUSD(s.price_usd)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input
              type="number"
              min="1"
              className="input"
              required
              value={svcForm.quantity}
              onChange={(e) => setSvcForm({ ...svcForm, quantity: e.target.value })}
            />
          </div>
          <div>
            <label className="label">{t.common.notes}</label>
            <input
              className="input"
              value={svcForm.notes}
              onChange={(e) => setSvcForm({ ...svcForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSvcModal(null)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.common.add}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
