import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [saving, setSaving] = useState(false);

  const changePassword = async (e) => {
    e.preventDefault();
    if (form.new_password !== form.confirm) {
      return toast.error('New passwords do not match');
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password', {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      toast.success('Password updated successfully');
      setForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="card p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-extrabold text-2xl flex items-center justify-center">
          {(user?.full_name || 'U').slice(0, 1).toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{user?.full_name}</h1>
          <p className="text-sm text-slate-500">{user?.email} • @{user?.username}</p>
          <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300">
            {t.roles[user?.role] || user?.role}
          </span>
        </div>
      </div>

      <form onSubmit={changePassword} className="card p-6 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <KeyRound className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-bold">Change Password</h2>
        </div>
        <div>
          <label className="label">Current Password</label>
          <input
            type="password"
            className="input"
            required
            value={form.current_password}
            onChange={(e) => setForm({ ...form, current_password: e.target.value })}
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              minLength={6}
              className="input"
              required
              value={form.new_password}
              onChange={(e) => setForm({ ...form, new_password: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input
              type="password"
              minLength={6}
              className="input"
              required
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}
