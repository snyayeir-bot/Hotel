import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatUSD } from '../utils/format';

export default function ReportsPage() {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [period, setPeriod] = useState('daily');
  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);

  const load = async () => {
    try {
      const res = await api.get('/reports', {
        params: { period, start_date: startDate, end_date: endDate },
      });
      setData(res.data);
    } catch {
      toast.error('Failed to load reports');
    }
  };

  useEffect(() => {
    load();
  }, [period, startDate, endDate]);

  const exportCsv = async () => {
    try {
      const res = await api.get('/reports/export', {
        params: { start_date: startDate, end_date: endDate },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hotel-report-${startDate}-to-${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch {
      toast.error('Export failed');
    }
  };

  const summary = data?.bookingSummary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t.nav.reports}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km' ? 'របាយការណ៍ចំណូលប្រចាំថ្ងៃ/ខែ និង Export CSV' : 'Daily/Monthly revenue analytics & CSV export'}
          </p>
        </div>
        <button onClick={exportCsv} className="btn-primary self-start sm:self-auto">
          <Download className="w-4 h-4" />
          {t.common.exportCsv}
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="label">Period</label>
          <select className="input" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <div>
          <label className="label">From</label>
          <input
            type="date"
            className="input"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div>
          <label className="label">To</label>
          <input
            type="date"
            className="input"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase">Total Bookings</p>
          <p className="text-2xl font-extrabold mt-1">{summary.total_bookings || 0}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase">Completed Stays</p>
          <p className="text-2xl font-extrabold mt-1 text-emerald-600">{summary.completed_stays || 0}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase">Nights Sold</p>
          <p className="text-2xl font-extrabold mt-1 text-indigo-600">{summary.total_nights_sold || 0}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase">Cancelled</p>
          <p className="text-2xl font-extrabold mt-1 text-rose-500">{summary.cancelled_bookings || 0}</p>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="card p-6">
        <h2 className="text-base font-bold mb-4">Revenue (USD)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.revenueRows || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" tickFormatter={(v) => `$${v}`} />
              <Tooltip
                formatter={(v) => [formatUSD(v), 'Revenue']}
                contentStyle={{
                  borderRadius: '12px',
                  background: 'rgba(15,23,42,0.95)',
                  border: 'none',
                  color: '#fff',
                }}
              />
              <Bar dataKey="revenue_usd" fill="#f59e0b" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Room Types */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold">Top Performing Room Types</h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(data?.topRoomTypes || []).map((rt) => (
            <div key={rt.name_en} className="px-6 py-3.5 flex items-center justify-between text-sm">
              <div>
                <p className="font-bold">{lang === 'km' ? rt.name_km : rt.name_en}</p>
                <p className="text-xs text-slate-400">{rt.bookings_count} bookings</p>
              </div>
              <span className="font-extrabold text-amber-600">{formatUSD(rt.room_revenue_usd)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
