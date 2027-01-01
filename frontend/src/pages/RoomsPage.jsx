import { useEffect, useState } from 'react';
import { Plus, Search, BedDouble, Users, Edit3, Trash2, Sparkles } from 'lucide-react';
import api from '../api/client';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatUSD } from '../utils/format';

const FALLBACK_ROOM_IMG =
  'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=70';

export default function RoomsPage() {
  const { lang, t } = useLanguage();
  const { hasRole } = useAuth();
  const toast = useToast();
  const canManage = hasRole('admin', 'manager');

  const [tab, setTab] = useState('rooms');
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState({
    room_number: '',
    floor: 1,
    room_type_id: '',
    price_usd: '',
    status: 'available',
    notes: '',
    image_url: '',
  });
  const [roomFile, setRoomFile] = useState(null);

  const [typeModal, setTypeModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState({
    name_en: '',
    name_km: '',
    base_price_usd: '',
    max_guests: 2,
    description_en: '',
    description_km: '',
    amenities: 'wifi, ac, tv',
    image_url: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [rRes, tRes] = await Promise.all([
        api.get('/rooms', { params: { status: statusFilter || undefined, search: search || undefined } }),
        api.get('/room-types'),
      ]);
      setRooms(rRes.data.rooms || []);
      setRoomTypes(tRes.data.roomTypes || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomFile(null);
    setRoomForm({
      room_number: '',
      floor: 1,
      room_type_id: roomTypes[0]?.id || '',
      price_usd: '',
      status: 'available',
      notes: '',
      image_url: '',
    });
    setRoomModal(true);
  };

  const openEditRoom = (room) => {
    setEditingRoom(room);
    setRoomFile(null);
    setRoomForm({
      room_number: room.room_number,
      floor: room.floor,
      room_type_id: room.room_type_id,
      price_usd: room.price_usd ?? '',
      status: room.status,
      notes: room.notes || '',
      image_url: room.image_url || '',
    });
    setRoomModal(true);
  };

  const saveRoom = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(roomForm).forEach(([k, v]) => fd.append(k, v));
      if (roomFile) fd.append('image', roomFile);
      if (editingRoom) {
        await api.put(`/rooms/${editingRoom.id}`, fd);
        toast.success(lang === 'km' ? 'កែប្រែបន្ទប់ជោគជ័យ' : 'Room updated');
      } else {
        await api.post('/rooms', fd);
        toast.success(lang === 'km' ? 'បង្កើតបន្ទប់ជោគជ័យ' : 'Room created');
      }
      setRoomModal(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving room');
    }
  };

  const updateRoomStatus = async (id, status) => {
    try {
      await api.patch(`/rooms/${id}/status`, { status });
      toast.success(lang === 'km' ? 'បានប្តូរស្ថានភាពបន្ទប់' : 'Room status updated');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error updating status');
    }
  };

  const deleteRoom = async (id) => {
    if (!window.confirm(lang === 'km' ? 'តើអ្នកចង់លុបបន្ទប់នេះមែនទេ?' : 'Delete this room?')) return;
    try {
      await api.delete(`/rooms/${id}`);
      toast.success(lang === 'km' ? 'លុបបន្ទប់ជោគជ័យ' : 'Room deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete room');
    }
  };

  const openCreateType = () => {
    setEditingType(null);
    setTypeForm({
      name_en: '',
      name_km: '',
      base_price_usd: '',
      max_guests: 2,
      description_en: '',
      description_km: '',
      amenities: 'wifi, ac, tv',
      image_url: '',
    });
    setTypeModal(true);
  };

  const openEditType = (rt) => {
    setEditingType(rt);
    const am = Array.isArray(rt.amenities) ? rt.amenities.join(', ') : '';
    setTypeForm({
      name_en: rt.name_en,
      name_km: rt.name_km,
      base_price_usd: rt.base_price_usd,
      max_guests: rt.max_guests,
      description_en: rt.description_en || '',
      description_km: rt.description_km || '',
      amenities: am,
      image_url: rt.image_url || '',
    });
    setTypeModal(true);
  };

  const saveType = async (e) => {
    e.preventDefault();
    try {
      if (editingType) {
        await api.put(`/room-types/${editingType.id}`, typeForm);
        toast.success(lang === 'km' ? 'កែប្រែប្រភេទបន្ទប់ជោគជ័យ' : 'Room type updated');
      } else {
        await api.post('/room-types', typeForm);
        toast.success(lang === 'km' ? 'បង្កើតប្រភេទបន្ទប់ជោគជ័យ' : 'Room type created');
      }
      setTypeModal(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving room type');
    }
  };

  const filteredRooms = rooms.filter((r) =>
    !search
      ? true
      : r.room_number.toLowerCase().includes(search.toLowerCase()) ||
        r.room_type_en?.toLowerCase().includes(search.toLowerCase()) ||
        r.room_type_km?.includes(search)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.rooms}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'គ្រប់គ្រងបន្ទប់ តម្លៃ រូបភាព និងស្ថានភាពបន្ទប់' : 'Manage rooms, pricing, photos, and availability'}
          </p>
        </div>
        {canManage && (
          <button
            onClick={tab === 'rooms' ? openCreateRoom : openCreateType}
            className="btn-primary self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            {tab === 'rooms'
              ? lang === 'km' ? 'បន្ថែមបន្ទប់' : 'Add Room'
              : lang === 'km' ? 'បន្ថែមប្រភេទបន្ទប់' : 'Add Room Type'}
          </button>
        )}
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          <button
            onClick={() => setTab('rooms')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === 'rooms'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'km' ? `បន្ទប់ (${rooms.length})` : `Rooms (${rooms.length})`}
          </button>
          <button
            onClick={() => setTab('types')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === 'types'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'km' ? `ប្រភេទបន្ទប់ (${roomTypes.length})` : `Room Types (${roomTypes.length})`}
          </button>
        </div>

        {tab === 'rooms' && (
          <div className="flex flex-wrap items-center gap-2.5">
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
              {['available', 'occupied', 'reserved', 'cleaning', 'maintenance'].map((s) => (
                <option key={s} value={s}>
                  {t.status[s]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'rooms' ? (
        filteredRooms.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredRooms.map((room) => (
              <div
                key={room.id}
                className="card overflow-hidden group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="relative h-44 overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <img
                    src={room.display_image_url || FALLBACK_ROOM_IMG}
                    alt={`Room ${room.room_number}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute top-3 right-3">
                    <Badge status={room.status} />
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-xl font-extrabold leading-none">#{room.room_number}</p>
                      <p className="text-xs text-slate-200 mt-1">
                        {lang === 'km' ? `ជាន់ទី ${room.floor}` : `Floor ${room.floor}`}
                      </p>
                    </div>
                    <p className="text-lg font-extrabold text-amber-300">
                      {formatUSD(room.effective_price_usd)}
                      <span className="text-[11px] text-white/80 font-normal">/nt</span>
                    </p>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">
                      {lang === 'km' ? room.room_type_km : room.room_type_en}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> {room.max_guests} guests
                      </span>
                      {room.notes && <span className="truncate">• {room.notes}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <select
                      className="input !py-1.5 !text-xs flex-1"
                      value={room.status}
                      onChange={(e) => updateRoomStatus(room.id, e.target.value)}
                    >
                      {['available', 'occupied', 'reserved', 'cleaning', 'maintenance'].map((s) => (
                        <option key={s} value={s}>
                          {t.status[s]}
                        </option>
                      ))}
                    </select>
                    {canManage && (
                      <>
                        <button
                          onClick={() => openEditRoom(room)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteRoom(room.id)}
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <EmptyState
              icon={BedDouble}
              title={loading ? t.common.loading : t.dashboard.noData}
              description={lang === 'km' ? 'សាកល្បងផ្លាស់ប្តូរតម្រង ឬបន្ថែមបន្ទប់ថ្មី' : 'Try changing filters or add a new room'}
            />
          </div>
        )
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {roomTypes.map((rt) => (
            <div key={rt.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                    {lang === 'km' ? rt.name_km : rt.name_en}
                  </h3>
                  <p className="text-xs text-slate-400">{lang === 'km' ? rt.name_en : rt.name_km}</p>
                </div>
                <span className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                  {formatUSD(rt.base_price_usd)}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                {lang === 'km' ? rt.description_km : rt.description_en}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(Array.isArray(rt.amenities) ? rt.amenities : []).map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    {a}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <span>
                  {rt.max_guests} guests • {rt.room_count} {t.common.room}
                </span>
                {canManage && (
                  <button
                    onClick={() => openEditType(rt)}
                    className="font-semibold text-amber-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> {t.common.edit}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Room Modal */}
      <Modal
        open={roomModal}
        onClose={() => setRoomModal(false)}
        title={editingRoom ? (lang === 'km' ? 'កែប្រែបន្ទប់' : 'Edit Room') : lang === 'km' ? 'បន្ថែមបន្ទប់ថ្មី' : 'Add New Room'}
      >
        <form onSubmit={saveRoom} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">{lang === 'km' ? 'លេខបន្ទប់' : 'Room Number'}</label>
              <input
                className="input"
                required
                value={roomForm.room_number}
                onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })}
              />
            </div>
            <div>
              <label className="label">{lang === 'km' ? 'ជាន់' : 'Floor'}</label>
              <input
                type="number"
                className="input"
                required
                value={roomForm.floor}
                onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">{lang === 'km' ? 'ប្រភេទបន្ទប់' : 'Room Type'}</label>
              <select
                className="input"
                required
                value={roomForm.room_type_id}
                onChange={(e) => setRoomForm({ ...roomForm, room_type_id: e.target.value })}
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {lang === 'km' ? rt.name_km : rt.name_en} ({formatUSD(rt.base_price_usd)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{lang === 'km' ? 'តម្លៃពិសេស (USD)' : 'Custom Price Override (USD)'}</label>
              <input
                type="number"
                step="0.01"
                className="input"
                placeholder="Optional"
                value={roomForm.price_usd}
                onChange={(e) => setRoomForm({ ...roomForm, price_usd: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">{lang === 'km' ? 'រូបភាព (URL ឬ Upload Cloudinary)' : 'Image URL (or upload to Cloudinary)'}</label>
            <input
              className="input mb-2"
              placeholder="https://..."
              value={roomForm.image_url}
              onChange={(e) => setRoomForm({ ...roomForm, image_url: e.target.value })}
            />
            <input
              type="file"
              accept="image/*"
              className="text-xs text-slate-500"
              onChange={(e) => setRoomFile(e.target.files?.[0] || null)}
            />
          </div>
          <div>
            <label className="label">{t.common.notes}</label>
            <input
              className="input"
              value={roomForm.notes}
              onChange={(e) => setRoomForm({ ...roomForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRoomModal(false)} className="btn-secondary">
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-primary">
              {t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      {/* Room Type Modal */}
      <Modal
        open={typeModal}
        onClose={() => setTypeModal(false)}
        title={editingType ? (lang === 'km' ? 'កែប្រែប្រភេទបន្ទប់' : 'Edit Room Type') : lang === 'km' ? 'បន្ថែមប្រភេទបន្ទប់' : 'Add Room Type'}
      >
        <form onSubmit={saveType} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Name (EN)</label>
              <input
                className="input"
                required
                value={typeForm.name_en}
                onChange={(e) => setTypeForm({ ...typeForm, name_en: e.target.value })}
              />
            </div>
            <div>
              <label className="label">ឈ្មោះ (ខ្មែរ)</label>
              <input
                className="input"
                required
                value={typeForm.name_km}
                onChange={(e) => setTypeForm({ ...typeForm, name_km: e.target.value })}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Base Price (USD)</label>
              <input
                type="number"
                step="0.01"
                className="input"
                required
                value={typeForm.base_price_usd}
                onChange={(e) => setTypeForm({ ...typeForm, base_price_usd: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Max Guests</label>
              <input
                type="number"
                min="1"
                className="input"
                required
                value={typeForm.max_guests}
                onChange={(e) => setTypeForm({ ...typeForm, max_guests: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Amenities (comma separated)</label>
            <input
              className="input"
              value={typeForm.amenities}
              onChange={(e) => setTypeForm({ ...typeForm, amenities: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Description (KM)</label>
            <textarea
              rows={2}
              className="input"
              value={typeForm.description_km}
              onChange={(e) => setTypeForm({ ...typeForm, description_km: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTypeModal(false)} className="btn-secondary">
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
