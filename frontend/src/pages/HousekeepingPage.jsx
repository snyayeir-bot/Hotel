import { useEffect, useState } from 'react';
import { Plus, CheckCircle2, Play, Trash2 } from 'lucide-react';
import api from '../api/client';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';

export default function HousekeepingPage() {
  const { lang, t } = useLanguage();
  const { hasRole } = useAuth();
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    room_id: '',
    task_type: 'cleaning',
    priority: 'medium',
    description: '',
    scheduled_date: new Date().toISOString().slice(0, 10),
  });

  const load = async () => {
    try {
      const [tRes, rRes] = await Promise.all([api.get('/housekeeping'), api.get('/rooms')]);
      setTasks(tRes.data.tasks || []);
      setRooms(rRes.data.rooms || []);
    } catch {
      toast.error('Failed to load tasks');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createTask = async (e) => {
    e.preventDefault();
    try {
      await api.post('/housekeeping', form);
      toast.success('Task created');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error creating task');
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/housekeeping/${id}/status`, { status });
      toast.success('Task updated');
      load();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    await api.delete(`/housekeeping/${id}`);
    toast.success('Task deleted');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.housekeeping}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'គ្រប់គ្រងការងារសម្អាត និងជួសជុលបន្ទប់' : 'Room cleaning schedules & maintenance requests'}
          </p>
        </div>
        <button
          onClick={() => {
            setForm({
              room_id: rooms[0]?.id || '',
              task_type: 'cleaning',
              priority: 'medium',
              description: '',
              scheduled_date: new Date().toISOString().slice(0, 10),
            });
            setModalOpen(true);
          }}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {lang === 'km' ? 'បង្កើតការងារថ្មី' : 'New Task'}
        </button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {tasks.map((task) => (
          <div key={task.id} className="card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-lg">
                  {t.common.room} #{task.room_number}
                </h3>
                <p className="text-xs text-slate-400 capitalize">
                  {task.task_type.replace('_', ' ')} • {formatDate(task.scheduled_date)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge status={task.status} />
                <Badge status={task.priority} label={task.priority.toUpperCase()} />
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">{task.description}</p>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex gap-1.5">
                {task.status === 'pending' && (
                  <button
                    onClick={() => updateStatus(task.id, 'in_progress')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                  >
                    <Play className="w-3.5 h-3.5" /> Start
                  </button>
                )}
                {task.status !== 'completed' && (
                  <button
                    onClick={() => updateStatus(task.id, 'completed')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Done
                  </button>
                )}
              </div>
              {hasRole('admin', 'manager') && (
                <button
                  onClick={() => remove(task.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Housekeeping Task">
        <form onSubmit={createTask} className="space-y-4">
          <div>
            <label className="label">{t.common.room}</label>
            <select
              className="input"
              required
              value={form.room_id}
              onChange={(e) => setForm({ ...form, room_id: e.target.value })}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.room_number} (Floor {r.floor})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={form.task_type}
                onChange={(e) => setForm({ ...form, task_type: e.target.value })}
              >
                <option value="cleaning">Cleaning</option>
                <option value="deep_clean">Deep Clean</option>
                <option value="inspection">Inspection</option>
                <option value="maintenance">Maintenance</option>
                <option value="repair">Repair</option>
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                className="input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Scheduled Date</label>
            <input
              type="date"
              className="input"
              required
              value={form.scheduled_date}
              onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })}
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
