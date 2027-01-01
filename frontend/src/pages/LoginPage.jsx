import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Hotel,
  Lock,
  Mail,
  User,
  Phone,
  ShieldCheck,
  Languages,
  Sun,
  Moon,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { NavLink, Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { login, setupAdmin } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { dark, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [needsSetup, setNeedsSetup] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    identifier: '',
    password: '',
    full_name: '',
    username: '',
    email: '',
    phone: '',
  });

  useEffect(() => {
    api
      .get('/auth/setup-status')
      .then((res) => setNeedsSetup(Boolean(res.data.needsSetup)))
      .catch(() => setNeedsSetup(false))
      .finally(() => setChecking(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (showSetup && needsSetup) {
        await setupAdmin({
          full_name: form.full_name,
          username: form.username,
          email: form.email,
          phone: form.phone,
          password: form.password,
        });
        toast.success(lang === 'km' ? 'បង្កើតគណនី Admin ជោគជ័យ!' : 'Admin account created!');
      } else {
        await login(form.identifier, form.password);
        toast.success(lang === 'km' ? 'ចូលប្រព័ន្ធជោគជ័យ!' : 'Signed in successfully!');
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to connect to server');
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
            <h1 className="text-xl font-extrabold text-white tracking-tight">{t.brand}</h1>
            <p className="text-xs text-amber-300 font-medium">{t.brandSub}</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 text-xs font-semibold mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Enterprise Hospitality Platform</span>
          </div>
          <h2 className="text-4xl font-extrabold text-white leading-tight tracking-tight">
            {t.auth.heroTitle}
          </h2>
          <p className="mt-4 text-slate-300 text-base leading-relaxed">{t.auth.heroDesc}</p>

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
                <p className="text-lg font-bold text-amber-300">{item.val}</p>
                <p className="text-xs text-slate-400 mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} {t.brand} Hotel Management System
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
              <Hotel className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-slate-900 dark:text-white">{t.brand}</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button onClick={toggleLang} className="btn-secondary !py-2 !px-3 text-xs">
              <Languages className="w-4 h-4 text-amber-500" />
              {lang === 'km' ? 'ខ្មែរ' : 'EN'}
            </button>
            <button onClick={toggleTheme} className="btn-secondary !p-2">
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-8">
            {showSetup && needsSetup && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20 text-xs font-semibold mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                First-time Setup
              </span>
            )}
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {showSetup && needsSetup ? t.auth.setupTitle : t.auth.welcomeBack}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              {showSetup && needsSetup ? t.auth.setupSub : t.auth.signInSub}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-sm text-rose-700 dark:text-rose-300 font-medium">
              {error}
            </div>
          )}

          {checking ? (
            <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {showSetup && needsSetup ? (
                <>
                  <div>
                    <label className="label">{t.auth.fullName}</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        className="input pl-10"
                        required
                        placeholder="Sokha Chan"
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="label">{t.auth.username}</label>
                      <input
                        className="input"
                        required
                        placeholder="admin"
                        value={form.username}
                        onChange={(e) => setForm({ ...form, username: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label">{t.auth.phone}</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          className="input pl-10"
                          placeholder="012 345 678"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="label">{t.auth.email}</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        className="input pl-10"
                        required
                        placeholder="admin@hotel.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="label">{t.auth.identifier}</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      className="input pl-10"
                      required
                      placeholder="admin or admin@hotel.com"
                      value={form.identifier}
                      onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="label">{t.auth.password}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    className="input pl-10"
                    required
                    minLength={showSetup && needsSetup ? 6 : 1}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full !py-3 mt-2">
                <span>{submitting ? t.common.loading : showSetup && needsSetup ? t.auth.createAdmin : t.auth.signIn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
        <div className="text-center text-xs text-slate-400 mb-2 font-bold space-x-3">
          <NavLink to="/register" className="hover:text-amber-500">
            {lang === 'km' ? 'បង្កើតគណនី' : 'Create Account'}
          </NavLink>
          {needsSetup && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setShowSetup((v) => !v);
              }}
              className="hover:text-amber-500"
            >
              {showSetup
                ? lang === 'km' ? '← ត្រឡប់ទៅ Login' : '← Back to Login'
                : lang === 'km' ? 'បង្កើត Admin ដំបូង' : 'Setup First Admin'}
            </button>
          )}
        </div>
        <div className="text-center text-xs text-slate-400">
          {lang === 'km' ? 'សុវត្ថិភាពខ្ពស់ • JWT & bcrypt' : 'Secured with JWT & bcrypt'}
        </div>
      </div>
    </div>
  );
}
