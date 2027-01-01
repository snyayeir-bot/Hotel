import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  DoorOpen,
  LogIn,
  LogOut,
  DollarSign,
  Sparkles,
  RefreshCw,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '../api/client';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import { useLanguage } from '../context/LanguageContext';
import { formatUSD, formatKHR, formatDate, ROOM_STATUS_COLORS } from '../utils/format';

export default function DashboardPage() {
  const { lang, t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const rate = Number(data?.settings?.usd_to_khr_rate || 4100);
  const pieData = (data?.roomStatusDistribution || []).filter((i) => i.value > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t.dashboard.subtitle}</p>
        </div>
        <button onClick={load} className="btn-secondary self-start sm:self-auto">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {t.common.refresh}
        </button>
      </div>

      {/* KPI Row 1 */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard
          title={t.dashboard.availableRooms}
          value={stats.available_rooms ?? 0}
          subtitle={`/ ${stats.total_rooms ?? 0} ${t.common.room}`}
          icon={DoorOpen}
          accent="emerald"
        />
        <StatCard
          title={t.dashboard.occupiedRooms}
          value={stats.occupied_rooms ?? 0}
          trend={`${stats.occupancy_rate ?? 0}%`}
          subtitle={t.dashboard.occupancyRate}
          icon={BedDouble}
          accent="rose"
        />
        <StatCard
          title={t.dashboard.revenueToday}
          value={formatUSD(stats.revenue_today_usd)}
          subtitle={formatKHR((stats.revenue_today_usd || 0) * rate)}
          icon={DollarSign}
          accent="amber"
        />
        <StatCard
          title={t.dashboard.revenueMonth}
          value={formatUSD(stats.revenue_month_usd)}
          subtitle={formatKHR((stats.revenue_month_usd || 0) * rate)}
          icon={TrendingUp}
          accent="indigo"
        />
      </div>

      {/* KPI Row 2 */}
      <div className="grid sm:grid-cols-3 gap-5">
        <StatCard
          title={t.dashboard.checkInsToday}
          value={stats.check_ins_today ?? 0}
          icon={LogIn}
          accent="sky"
        />
        <StatCard
          title={t.dashboard.checkOutsToday}
          value={stats.check_outs_today ?? 0}
          icon={LogOut}
          accent="violet"
        />
        <StatCard
          title={t.dashboard.pendingTasks}
          value={stats.pending_tasks ?? 0}
          icon={Sparkles}
          accent="amber"
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Revenue Area Chart */}
        <div className="card p-6 lg:col-span-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.dashboard.revenueChart}
            </h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300">
              1 USD = {rate.toLocaleString()} ៛
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.revenueSeries || []}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  formatter={(v) => [formatUSD(v), 'Revenue']}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(148,163,184,0.2)',
                    background: 'rgba(15,23,42,0.95)',
                    color: '#fff',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue_usd"
                  stroke="#f59e0b"
                  strokeWidth={3}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Room Status Donut */}
        <div className="card p-6 lg:col-span-4 flex flex-col">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            {t.dashboard.roomStatusChart}
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="key"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.key} fill={ROOM_STATUS_COLORS[entry.key] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [val, t.status[name] || name]}
                  contentStyle={{
                    borderRadius: '12px',
                    background: 'rgba(15,23,42,0.95)',
                    border: 'none',
                    color: '#fff',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {(data?.roomStatusDistribution || []).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: ROOM_STATUS_COLORS[item.key] }}
                  />
                  <span className="truncate text-slate-600 dark:text-slate-300 font-medium">
                    {t.status[item.key]}
                  </span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="card lg:col-span-7 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.dashboard.recentBookings}
            </h2>
            <Link
              to="/bookings"
              className="text-xs font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 hover:underline"
            >
              {t.common.all} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-800/40 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">{t.common.guest}</th>
                  <th className="px-5 py-3 text-left">{t.common.room}</th>
                  <th className="px-5 py-3 text-left">{t.common.date}</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.recentBookings || []).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{b.guest_name}</p>
                      <p className="text-xs text-slate-400">{b.booking_code}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-bold text-slate-800 dark:text-slate-100">#{b.room_number}</span>
                      <p className="text-xs text-slate-400">
                        {lang === 'km' ? b.room_type_km : b.room_type_en}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDate(b.check_in_date)} → {formatDate(b.check_out_date)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Badge status={b.status} />
                    </td>
                  </tr>
                ))}
                {!data?.recentBookings?.length && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                      {t.dashboard.noData}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card lg:col-span-5 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.dashboard.todayActivity}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(data?.todayArrivals || []).map((item) => (
              <div key={item.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {item.guest_name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {t.common.room} #{item.room_number} • {item.guest_phone}
                  </p>
                </div>
                <Badge status={item.status} />
              </div>
            ))}
            {!data?.todayArrivals?.length && (
              <div className="px-6 py-10 text-center text-sm text-slate-400">
                {t.dashboard.noData}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
