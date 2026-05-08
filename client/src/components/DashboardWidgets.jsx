import { getDashboardThemeClasses } from '../utils/themeClasses.js';

function getStatusTone(status) {
  const tones = {
    approved: 'border-green-500/30 bg-green-50 text-green-700 dark:border-green-400/30 dark:bg-green-400/10 dark:text-green-200',
    pending: 'border-amber-500/30 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200',
    rejected: 'border-rose-500/30 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-200',
  };

  return tones[status] || 'border-cyan-500/30 bg-cyan-50 text-cyan-700 dark:border-cyan-400/30 dark:bg-cyan-400/10 dark:text-cyan-200';
}

function getBarHeightClass(count, maxCount) {
  if (maxCount <= 0 || count <= 0) {
    return 'h-2';
  }

  const ratio = count / maxCount;

  if (ratio >= 0.85) {
    return 'h-28';
  }

  if (ratio >= 0.65) {
    return 'h-24';
  }

  if (ratio >= 0.45) {
    return 'h-20';
  }

  if (ratio >= 0.25) {
    return 'h-14';
  }

  return 'h-8';
}

function buildChartPoints(points, width, height) {
  const paddingX = 28;
  const paddingY = 24;
  const maxValue = Math.max(...points.map((point) => point.value), 1);
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingY * 2;

  return points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : paddingX + (index / (points.length - 1)) * usableWidth;
    const y = height - paddingY - (point.value / maxValue) * usableHeight;

    return {
      ...point,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
    };
  });
}

export function DashboardCard({ children, className = '' }) {
  const themeClasses = getDashboardThemeClasses();

  return (
    <section className={`${themeClasses.card} ${className}`}>
      {children}
    </section>
  );
}

export function MetricTile({ label, value, helper, tone = 'cyan' }) {
  const tones = {
    amber: 'text-amber-700 dark:text-amber-200',
    cyan: 'text-cyan-700 dark:text-cyan-200',
    emerald: 'text-emerald-700 dark:text-emerald-200',
    rose: 'text-rose-700 dark:text-rose-200',
  };

  return (
    <DashboardCard>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className={`mt-3 text-3xl font-semibold ${tones[tone] || tones.cyan}`}>{value}</p>
      {helper ? <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{helper}</p> : null}
    </DashboardCard>
  );
}

export function StatusPill({ status }) {
  const label = status ? status.replace(/_/g, ' ') : 'none';

  return (
    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${getStatusTone(status)}`}>
      {label}
    </span>
  );
}

export function LineChart({ points = [], title, subtitle }) {
  const width = 640;
  const height = 190;
  const chartPoints = buildChartPoints(points.length > 0 ? points : [{ label: 'Today', value: 0 }], width, height);
  const pointString = chartPoints.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <DashboardCard className="overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{title}</p>
          {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
        </div>
        <span className="rounded-full border border-emerald-600/20 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200">
          Live
        </span>
      </div>

      <svg className="mt-4 h-52 w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        <defs>
          <linearGradient id={`chart-fill-${title.replace(/\s+/g, '-')}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={`M 28 ${height - 24} L ${pointString} L ${width - 28} ${height - 24} Z`} fill={`url(#chart-fill-${title.replace(/\s+/g, '-')})`} />
        <polyline
          className="stroke-cyan-700 dark:stroke-emerald-200"
          fill="none"
          points={pointString}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        />
        {chartPoints.map((point) => (
          <circle
            key={`${point.label}-${point.x}`}
            className="fill-white stroke-cyan-700 dark:fill-slate-950 dark:stroke-emerald-200"
            cx={point.x}
            cy={point.y}
            r="5"
            strokeWidth="3"
          />
        ))}
      </svg>

      <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-4 lg:grid-cols-7">
        {chartPoints.map((point) => (
          <span key={point.label} className="truncate">
            {point.label}
          </span>
        ))}
      </div>
    </DashboardCard>
  );
}

export function StatusBars({ breakdown = [] }) {
  const maxCount = Math.max(...breakdown.map((item) => item.count), 0);

  return (
    <DashboardCard>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Status Breakdown</p>
      <div className="mt-6 flex h-36 items-end gap-4">
        {breakdown.map((item) => (
          <div key={item.status} className="flex flex-1 flex-col items-center gap-2">
            <div className={`w-full rounded-t-lg ${getBarHeightClass(item.count, maxCount)} ${getStatusTone(item.status)}`} />
            <p className="text-2xl font-semibold text-slate-950 dark:text-slate-100">{item.count}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
