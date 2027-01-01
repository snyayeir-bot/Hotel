
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Hotel,
  Lock,
  Mail,
  User,
  Phone,
  Languages,
  Sun,
  Moon,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const { lang, toggleLang, t } = useLanguage();
  const { dark, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm_password) {
      setError(
        lang === 'km'
          ? 'ពាក្យសម្ងាត់មិនត្រូវគ្នាទេ!'
          : 'Passwords do not match!'
      );
      return;
    }

    setSubmitting(true);

    try {
      await api.post('/auth/register', {
        full_name: form.full_name,
        username: form.username,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });

      toast.success(
        lang === 'km'
          ? 'ចុះឈ្មោះគណនីជោគជ័យ!'
          : 'Account registered successfully!'
      );

      navigate('/login');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to connect to server'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-[#0B1120]">

      {/* Left Luxury Hero */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-slate-950 p-12 flex-col justify-between">

        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=80')",
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-tr from-slate-950 via-slate-950/80 to-amber-900/30" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-xl shadow-amber-500/30">
            <Hotel className="w-6 h-6 text-white" />
          </div>

          <div>
            <h1 className="text-xl font-extrabold text-white tracking-tight">
              {t.brand}
            </h1>
            <p className="text-xs text-amber-300 font-medium">
              {t.brandSub}
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Enterprise Hospitality Platform</span>
          </div>

          <h2 className="text-4xl font-extrabold text-white leading-tight tracking-tight">
            {lang === 'km'
              ? 'ចាប់ផ្តើមប្រើប្រាស់ប្រព័ន្ធគ្រប់គ្រងសណ្ឋាគារ'
              : 'Create Your Account'}
          </h2>

          <p className="mt-4 text-slate-300 text-base leading-relaxed">
            {lang === 'km'
              ? 'ចុះឈ្មោះដើម្បីចាប់ផ្តើមគ្រប់គ្រងប្រព័ន្ធសណ្ឋាគាររបស់អ្នកប្រកបដោយប្រសិទ្ធភាព។'
              : 'Register your account and experience a modern hotel management platform.'}
          </p>

          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              { label: 'Multi-Currency', val: 'USD & KHR' },
              { label: 'Cloud Ready', val: 'TiDB SSL' },
              { label: 'Role Security', val: '4 Roles' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-4"
              >
                <p className="text-lg font-bold text-amber-300">
                  {item.val}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} {t.brand} Hotel Management System
        </p>
      </div>

      {/* Right Register Form */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10">

        {/* Header */}
        <div className="flex items-center justify-between">

          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
              <Hotel className="w-5 h-5 text-white" />
            </div>

            <span className="font-extrabold text-slate-900 dark:text-white">
              {t.brand}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">

            <button
              onClick={toggleLang}
              className="btn-secondary !py-2 !px-3 text-xs"
            >
              <Languages className="w-4 h-4 text-amber-500" />
              {lang === 'km' ? 'ខ្មែរ' : 'EN'}
            </button>

            <button
              onClick={toggleTheme}
              className="btn-secondary !p-2"
            >
              {dark
                ? <Sun className="w-4 h-4 text-amber-400" />
                : <Moon className="w-4 h-4" />}
            </button>

          </div>
        </div>

        {/* Register Content */}
        <div className="w-full max-w-md mx-auto my-auto py-8">

          <div className="mb-8">

            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {lang === 'km' ? 'បង្កើតគណនី' : 'Create Account'}
            </h2>

            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              {lang === 'km'
                ? 'បំពេញព័ត៌មានខាងក្រោមដើម្បីចុះឈ្មោះ'
                : 'Fill in your information to register'}
            </p>

          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-sm text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Full Name */}
            <div>
              <label className="label">
                {t.auth.fullName}
              </label>

              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                <input
                  className="input pl-10"
                  required
                  placeholder="Sokha Chan"
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Username & Phone */}
            <div className="grid sm:grid-cols-2 gap-4">

              <div>
                <label className="label">
                  {t.auth.username}
                </label>

                <input
                  className="input"
                  required
                  placeholder="username"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="label">
                  {t.auth.phone}
                </label>

                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                  <input
                    className="input pl-10"
                    placeholder="012 345 678"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                  />
                </div>
              </div>

            </div>

            {/* Email */}
            <div>
              <label className="label">
                {t.auth.email}
              </label>

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                <input
                  type="email"
                  className="input pl-10"
                  required
                  placeholder="example@hotel.com"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="label">
                {t.auth.password}
              </label>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                <input
                  type="password"
                  className="input pl-10"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="label">
                {lang === 'km' ? 'បញ្ជាក់ពាក្យសម្ងាត់' : 'Confirm Password'}
              </label>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />

                <input
                  type="password"
                  className="input pl-10"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={form.confirm_password}
                  onChange={(e) =>
                    setForm({ ...form, confirm_password: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full !py-3 mt-2"
            >
              <span>
                {submitting
                  ? t.common.loading
                  : lang === 'km'
                    ? 'ចុះឈ្មោះ'
                    : 'Register'}
              </span>

              <ArrowRight className="w-4 h-4" />
            </button>

          </form>

          {/* Login Link */}
          <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
            {lang === 'km'
              ? 'មានគណនីរួចហើយ? '
              : 'Already have an account? '}

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="font-bold text-amber-500 hover:text-amber-600"
            >
              {lang === 'km' ? 'ចូលប្រព័ន្ធ' : 'Sign In'}
            </button>
          </p>

        </div>

        <div className="text-center text-xs text-slate-400">
          {lang === 'km'
            ? 'សុវត្ថិភាពខ្ពស់ • JWT & bcrypt'
            : 'Secured with JWT & bcrypt'}
        </div>

      </div>
    </div>
  );
}
