export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'amber', trend }) {
  const accents = {
    amber: 'from-amber-500 to-orange-500 shadow-amber-500/20',
    emerald: 'from-emerald-500 to-teal-500 shadow-emerald-500/20',
    rose: 'from-rose-500 to-pink-500 shadow-rose-500/20',
    indigo: 'from-indigo-500 to-blue-500 shadow-indigo-500/20',
    sky: 'from-sky-500 to-cyan-500 shadow-sky-500/20',
    violet: 'from-violet-500 to-purple-500 shadow-violet-500/20',
  };

  return (
    <div className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {value}
          </p>
          {(subtitle || trend) && (
            <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {trend && (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{trend}</span>
              )}
              {subtitle && <span className="truncate">{subtitle}</span>}
            </div>
          )}
        </div>
        {Icon && (
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${
              accents[accent] || accents.amber
            } flex items-center justify-center text-white shadow-lg shrink-0`}
          >
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
}
