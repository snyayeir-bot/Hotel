import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Users,
  BedDouble,
  Calendar,
  CreditCard,
  CheckCircle2,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  IdCard,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatUSD, formatKHR } from '../utils/format';

export default function NewRentalPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [guestMode, setGuestMode] = useState('new'); // 'new' | 'existing'
  const [guests, setGuests] = useState([]);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [settings, setSettings] = useState({ tax_rate: 10, usd_to_khr_rate: 4100 });
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);

  const [form, setForm] = useState({
    guest_id: '',
    full_name: '',
    gender: 'male',
    phone: '',
    email: '',
    nationality: 'Cambodian',
    id_type: 'national_id',
    id_number: '',
    address: '',
    check_in_date: today,
    check_out_date: tomorrow,
    room_id: '',
    adults: 1,
    children: 0,
    special_requests: '',
    check_in_now: true,
    deposit_amount: '',
    deposit_currency: 'USD',
    payment_method: 'cash',
    reference_number: '',
  });

  useEffect(() => {
    Promise.all([api.get('/guests'), api.get('/settings')])
      .then(([gRes, sRes]) => {
        setGuests(gRes.data.guests || []);
        if (sRes.data.settings) setSettings(sRes.data.settings);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.check_in_date || !form.check_out_date || form.check_out_date <= form.check_in_date) {
      setAvailableRooms([]);
      return;
    }
    setLoadingRooms(true);
    api
      .get('/rooms/available', {
        params: {
          check_in_date: form.check_in_date,
          check_out_date: form.check_out_date,
        },
      })
      .then((res) => {
        const list = res.data.rooms || [];
        setAvailableRooms(list);
        if (list.length && !list.find((r) => String(r.id) === String(form.room_id))) {
          setForm((prev) => ({ ...prev, room_id: String(list[0].id) }));
        } else if (!list.length) {
          setForm((prev) => ({ ...prev, room_id: '' }));
        }
      })
      .catch(() => setAvailableRooms([]))
      .finally(() => setLoadingRooms(false));
  }, [form.check_in_date, form.check_out_date]);

  const nights = useMemo(() => {
    if (!form.check_in_date || !form.check_out_date || form.check_out_date <= form.check_in_date) {
      return 0;
    }
    const ms = new Date(`${form.check_out_date}T00:00:00Z`) - new Date(`${form.check_in_date}T00:00:00Z`);
    return Math.max(1, Math.round(ms / 86400000));
  }, [form.check_in_date, form.check_out_date]);

  const selectedRoom = availableRooms.find((r) => String(r.id) === String(form.room_id));
  const rate = Number(settings.usd_to_khr_rate || 4100);
  const taxRate = Number(settings.tax_rate || 0);
  const roomSubtotal = selectedRoom ? nights * Number(selectedRoom.effective_price_usd) : 0;
  const taxAmount = (roomSubtotal * taxRate) / 100;
  const grandTotalUsd = roomSubtotal + taxAmount;
  const grandTotalKhr = Math.round(grandTotalUsd * rate);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.room_id) {
      return toast.error(lang === 'km' ? 'សូមជ្រើសរើសបន្ទប់ទំនេរ' : 'Please select an available room');
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        guest_id: guestMode === 'existing' ? form.guest_id : undefined,
        deposit_amount: form.deposit_amount ? Number(form.deposit_amount) : 0,
      };
      const res = await api.post('/bookings/walk-in', payload);
      setCreatedResult(res.data);
      toast.success(
        lang === 'km'
          ? `ចុះឈ្មោះជួលបន្ទប់ជោគជ័យ! (${res.data.booking_code})`
          : `New rental created! (${res.data.booking_code})`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register new guest rental');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="card p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {lang === 'km' ? 'ចុះឈ្មោះជួលបន្ទប់ជោគជ័យ!' : 'Guest Checked In Successfully!'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'km' ? 'លេខកូដកក់បន្ទប់៖' : 'Booking Code:'}{' '}
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                {createdResult.booking_code}
              </span>
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-sm space-y-1 text-left">
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'km' ? 'ស្ថានភាព' : 'Status'}</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {t.status[createdResult.status] || createdResult.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'km' ? 'បន្ទប់' : 'Room'}</span>
              <span className="font-bold">#{selectedRoom?.room_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{lang === 'km' ? 'ចំនួនយប់' : 'Nights'}</span>
              <span className="font-bold">{nights}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-500">{lang === 'km' ? 'សរុប' : 'Total'}</span>
              <span className="font-extrabold text-amber-600">{formatUSD(grandTotalUsd)}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setCreatedResult(null);
                setForm({
                  guest_id: '',
                  full_name: '',
                  gender: 'male',
                  phone: '',
                  email: '',
                  nationality: 'Cambodian',
                  id_type: 'national_id',
                  id_number: '',
                  address: '',
                  check_in_date: today,
                  check_out_date: tomorrow,
                  room_id: '',
                  adults: 1,
                  children: 0,
                  special_requests: '',
                  check_in_now: true,
                  deposit_amount: '',
                  deposit_currency: 'USD',
                  payment_method: 'cash',
                  reference_number: '',
                });
              }}
              className="btn-secondary"
            >
              <UserPlus className="w-4 h-4" />
              {lang === 'km' ? 'បញ្ចូលភ្ញៀវថ្មីទៀត' : 'Register Another'}
            </button>
            <button onClick={() => navigate('/invoices')} className="btn-primary">
              {lang === 'km' ? 'ទៅកាន់វិក្កយបត្រ' : 'View Invoice'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {lang === 'km' ? 'ចុះឈ្មោះអ្នកជួលបន្ទប់ថ្មី' : 'New Guest Walk-in / Check-in'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km'
              ? 'បញ្ចូលព័ត៌មានភ្ញៀវ ជ្រើសបន្ទប់ទំនេរ Check-in និងទទួលប្រាក់កក់ក្នុងទំព័រតែមួយ'
              : 'Register guest info, pick an available room, check in & collect payment in one step'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Guest Information */}
          <div className="card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  1
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">
                    {lang === 'km' ? 'ព័ត៌មានភ្ញៀវ' : 'Guest Information'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {lang === 'km' ? 'បញ្ចូលភ្ញៀវថ្មី ឬជ្រើសភ្ញៀវចាស់' : 'Add a new guest or select a returning guest'}
                  </p>
                </div>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setGuestMode('new')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    guestMode === 'new'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {lang === 'km' ? 'ភ្ញៀវថ្មី' : 'New Guest'}
                </button>
                <button
                  type="button"
                  onClick={() => setGuestMode('existing')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    guestMode === 'existing'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  {lang === 'km' ? 'ភ្ញៀវចាស់' : 'Existing'}
                </button>
              </div>
            </div>

            {guestMode === 'existing' ? (
              <div>
                <label className="label">{lang === 'km' ? 'ជ្រើសរើសភ្ញៀវ' : 'Select Guest'}</label>
                <select
                  className="input"
                  required
                  value={form.guest_id}
                  onChange={(e) => setForm({ ...form, guest_id: e.target.value })}
                >
                  <option value="">-- {lang === 'km' ? 'ជ្រើសរើសភ្ញៀវ' : 'Select Guest'} --</option>
                  {guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.full_name} — {g.phone} ({g.id_number || g.nationality})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">{lang === 'km' ? 'ឈ្មោះពេញ *' : 'Full Name *'}</label>
                    <input
                      className="input"
                      required
                      placeholder={lang === 'km' ? 'ឧ. សុខ ដារ៉ា' : 'e.g. Sok Dara'}
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">{lang === 'km' ? 'លេខទូរស័ព្ទ *' : 'Phone Number *'}</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        className="input pl-10"
                        required
                        placeholder="012 345 678"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="label">{lang === 'km' ? 'ភេទ' : 'Gender'}</label>
                    <select
                      className="input"
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="male">{lang === 'km' ? 'ប្រុស' : 'Male'}</option>
                      <option value="female">{lang === 'km' ? 'ស្រី' : 'Female'}</option>
                      <option value="other">{lang === 'km' ? 'ផ្សេងៗ' : 'Other'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">{lang === 'km' ? 'សញ្ជាតិ' : 'Nationality'}</label>
                    <input
                      className="input"
                      value={form.nationality}
                      onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">{lang === 'km' ? 'អ៊ីមែល' : 'Email'}</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        className="input pl-10"
                        placeholder="optional"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">{lang === 'km' ? 'ប្រភេទឯកសារ' : 'ID Type'}</label>
                    <select
                      className="input"
                      value={form.id_type}
                      onChange={(e) => setForm({ ...form, id_type: e.target.value })}
                    >
                      <option value="national_id">{lang === 'km' ? 'អត្តសញ្ញាណប័ណ្ណ' : 'National ID'}</option>
                      <option value="passport">{lang === 'km' ? 'លិខិតឆ្លងដែន (Passport)' : 'Passport'}</option>
                      <option value="driver_license">{lang === 'km' ? 'ប័ណ្ណបើកបរ' : 'Driver License'}</option>
                      <option value="other">{lang === 'km' ? 'ផ្សេងៗ' : 'Other'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">{lang === 'km' ? 'លេខអត្តសញ្ញាណប័ណ្ណ / Passport' : 'ID / Passport Number'}</label>
                    <div className="relative">
                      <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        className="input pl-10"
                        placeholder="010234567"
                        value={form.id_number}
                        onChange={(e) => setForm({ ...form, id_number: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="label">{lang === 'km' ? 'អាសយដ្ឋាន' : 'Address'}</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      className="input pl-10"
                      placeholder={lang === 'km' ? 'ភ្នំពេញ / ខេត្ត...' : 'City / Province'}
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Stay Dates & Room Selection */}
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                2
              </div>
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  {lang === 'km' ? 'កាលបរិច្ឆេទស្នាក់នៅ & ជ្រើសបន្ទប់' : 'Stay Dates & Room Selection'}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === 'km' ? 'បង្ហាញតែបន្ទប់ដែលទំនេរមិនជាន់គ្នា' : 'Only non-overlapping available rooms are shown'}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-4">
              <div>
                <label className="label flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Check-in
                </label>
                <input
                  type="date"
                  className="input"
                  required
                  value={form.check_in_date}
                  onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
                />
              </div>
              <div>
                <label className="label flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Check-out
                </label>
                <input
                  type="date"
                  className="input"
                  required
                  value={form.check_out_date}
                  onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{lang === 'km' ? 'មនុស្សធំ' : 'Adults'}</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  className="input"
                  value={form.adults}
                  onChange={(e) => setForm({ ...form, adults: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{lang === 'km' ? 'កុមារ' : 'Children'}</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  className="input"
                  value={form.children}
                  onChange={(e) => setForm({ ...form, children: e.target.value })}
                />
              </div>
            </div>

            {/* Room Picker Grid */}
            <div>
              <label className="label">
                {lang === 'km'
                  ? `ជ្រើសបន្ទប់ទំនេរ (${availableRooms.length})`
                  : `Choose Available Room (${availableRooms.length})`}
              </label>
              {loadingRooms ? (
                <div className="py-6 text-center text-sm text-slate-400">{t.common.loading}</div>
              ) : availableRooms.length ? (
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {availableRooms.map((r) => {
                    const active = String(form.room_id) === String(r.id);
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => setForm({ ...form, room_id: String(r.id) })}
                        className={`p-3.5 rounded-2xl border text-left transition-all ${
                          active
                            ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-500/15 ring-2 ring-amber-500/25'
                            : 'border-slate-200 dark:border-slate-700 hover:border-amber-300 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <BedDouble className="w-4 h-4 text-amber-500" />#{r.room_number}
                          </span>
                          <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                            {formatUSD(r.effective_price_usd)}/nt
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-1 truncate">
                          {lang === 'km' ? r.room_type_km : r.room_type_en}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {lang === 'km' ? `ជាន់ទី ${r.floor}` : `Floor ${r.floor}`} • {r.max_guests} guests
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500">
                  {lang === 'km'
                    ? 'មិនមានបន្ទប់ទំនេរសម្រាប់កាលបរិច្ឆេទនេះទេ'
                    : 'No available rooms for selected dates'}
                </div>
              )}
            </div>

            <div>
              <label className="label">{lang === 'km' ? 'សំណើពិសេស / កំណត់ចំណាំ' : 'Special Requests / Notes'}</label>
              <input
                className="input"
                placeholder={lang === 'km' ? 'ឧ. សុំខ្នើយបន្ថែម, ម៉ោងចូល...' : 'Extra pillow, late check-out...'}
                value={form.special_requests}
                onChange={(e) => setForm({ ...form, special_requests: e.target.value })}
              />
            </div>

            <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 cursor-pointer border border-slate-200/70 dark:border-slate-700">
              <input
                type="checkbox"
                checked={form.check_in_now}
                onChange={(e) => setForm({ ...form, check_in_now: e.target.checked })}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'km' ? 'Check-in ចូលស្នាក់នៅភ្លាមៗ' : 'Check in immediately'}
                </p>
                <p className="text-xs text-slate-400">
                  {lang === 'km'
                    ? 'ដូរស្ថានភាពបន្ទប់ទៅ "មានភ្ញៀវ" ដោយស្វ័យប្រវត្តិ'
                    : 'Automatically sets room status to Occupied'}
                </p>
              </div>
            </label>
          </div>

          {/* Step 3: Optional Deposit / Payment */}
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
                3
              </div>
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  {lang === 'km' ? 'ប្រាក់កក់ / បង់ប្រាក់ដំបូង (ស្រេចចិត្ត)' : 'Deposit / Payment (Optional)'}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === 'km' ? 'អាចទទួលប្រាក់ជា USD ឬ KHR' : 'Accept initial deposit in USD or KHR'}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-4">
              <div>
                <label className="label">{lang === 'km' ? 'រូបិយប័ណ្ណ' : 'Currency'}</label>
                <select
                  className="input"
                  value={form.deposit_currency}
                  onChange={(e) => setForm({ ...form, deposit_currency: e.target.value })}
                >
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </select>
              </div>
              <div>
                <label className="label">{lang === 'km' ? 'ចំនួនប្រាក់' : 'Amount'}</label>
                <input
                  type="number"
                  step={form.deposit_currency === 'KHR' ? '100' : '0.01'}
                  min="0"
                  className="input"
                  placeholder="0.00"
                  value={form.deposit_amount}
                  onChange={(e) => setForm({ ...form, deposit_amount: e.target.value })}
                />
              </div>
              <div>
                <label className="label">{lang === 'km' ? 'វិធីបង់ប្រាក់' : 'Method'}</label>
                <select
                  className="input"
                  value={form.payment_method}
                  onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                >
                  <option value="cash">Cash</option>
                  <option value="aba_khqr">ABA KHQR</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="label">{lang === 'km' ? 'លេខយោង' : 'Ref #'}</label>
                <input
                  className="input"
                  placeholder="Optional"
                  value={form.reference_number}
                  onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Sticky Summary */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Sparkles className="w-4 h-4" />
              <h3 className="font-extrabold text-sm uppercase tracking-wider">
                {lang === 'km' ? 'សង្ខេបការជួលបន្ទប់' : 'Rental Summary'}
              </h3>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'km' ? 'ភ្ញៀវ' : 'Guest'}</span>
                <span className="font-bold text-slate-900 dark:text-white truncate max-w-[180px]">
                  {guestMode === 'existing'
                    ? guests.find((g) => String(g.id) === String(form.guest_id))?.full_name || '—'
                    : form.full_name || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'km' ? 'បន្ទប់' : 'Room'}</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedRoom ? `#${selectedRoom.room_number}` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'km' ? 'ចំនួនយប់' : 'Duration'}</span>
                <span className="font-bold">{nights} night(s)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'km' ? 'តម្លៃបន្ទប់' : 'Room Subtotal'}</span>
                <span className="font-semibold">{formatUSD(roomSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tax ({taxRate}%)</span>
                <span className="font-semibold">{formatUSD(taxAmount)}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex justify-between items-baseline">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {lang === 'km' ? 'សរុប (USD)' : 'Total (USD)'}
                </span>
                <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {formatUSD(grandTotalUsd)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>KHR (@ {rate.toLocaleString()})</span>
                <span className="font-bold">{formatKHR(grandTotalKhr)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !availableRooms.length}
              className="btn-primary w-full !py-3 text-base"
            >
              <CreditCard className="w-4 h-4" />
              {submitting
                ? t.common.loading
                : form.check_in_now
                ? lang === 'km'
                  ? 'ចុះឈ្មោះ & Check-in ភ្លាម'
                  : 'Register & Check In Now'
                : lang === 'km'
                ? 'រក្សាទុកការកក់'
                : 'Save Reservation'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
