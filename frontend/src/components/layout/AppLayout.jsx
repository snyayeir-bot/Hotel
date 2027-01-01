import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BedDouble,
  CalendarCheck2,
  Users,
  UserPlus,
  ReceiptText,
  ConciergeBell,
  Sparkles,
  UserCog,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Languages,
  LogOut,
  Menu,
  X,
  KeyRound,
  Hotel,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

export default function AppLayout() {
  const { user, logout, hasRole } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, roles: ['admin', 'manager', 'receptionist', 'housekeeping'] },
    { to: '/new-rental', label: t.nav.newRental, icon: UserPlus, roles: ['admin', 'manager', 'receptionist'] },
    { to: '/rooms', label: t.nav.rooms, icon: BedDouble, roles: ['admin', 'manager', 'receptionist', 'housekeeping'] },
    { to: '/bookings', label: t.nav.bookings, icon: CalendarCheck2, roles: ['admin', 'manager', 'receptionist'] },
    { to: '/guests', label: t.nav.guests, icon: Users, roles: ['admin', 'manager', 'receptionist'] },
    { to: '/invoices', label: t.nav.invoices, icon: ReceiptText, roles: ['admin', 'manager', 'receptionist'] },
    { to: '/services', label: t.nav.services, icon: ConciergeBell, roles: ['admin', 'manager', 'receptionist'] },
    { to: '/housekeeping', label: t.nav.housekeeping, icon: Sparkles, roles: ['admin', 'manager', 'receptionist', 'housekeeping'] },
    { to: '/staff', label: t.nav.staff, icon: UserCog, roles: ['admin', 'manager'] },
    { to: '/reports', label: t.nav.reports, icon: BarChart3, roles: ['admin', 'manager'] },
    { to: '/settings', label: t.nav.settings, icon: Settings, roles: ['admin', 'manager'] },
  ].filter((item) => hasRole(...item.roles));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200">
      {/* Brand */}
      <div className="px-5 py-5 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
            <Hotel className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-white text-base truncate leading-tight">
              {t.brand}
            </h1>
            <p className="text-[11px] text-amber-400/90 font-medium truncate">
              {t.brandSub}
            </p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/10 text-amber-300 border border-amber-500/25 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`
              }
            >
              <Icon className="w-4.5 h-4.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* User Card */}
      <div className="p-3 border-t border-slate-800/80 space-y-2">
        <NavLink
          to="/profile"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 transition border border-slate-800"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
            {(user?.full_name || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {t.roles[user?.role] || user?.role}
            </p>
          </div>
          <KeyRound className="w-4 h-4 text-slate-500 shrink-0" />
        </NavLink>

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition"
        >
          <LogOut className="w-4 h-4" />
          {t.nav.logout}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {new Date().toLocaleDateString(lang === 'km' ? 'km-KH' : 'en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <button
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
              title="Switch Language"
            >
              <Languages className="w-4 h-4 text-amber-500" />
              <span>{lang === 'km' ? 'ខ្មែរ' : 'EN'}</span>
            </button>

            {/* Dark mode toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
              title="Toggle Dark Mode"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
