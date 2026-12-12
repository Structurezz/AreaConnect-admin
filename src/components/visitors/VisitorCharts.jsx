import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { bucketLabel, delta, nf, pctFmt, ACCENT } from './visitorUtils';

// Lightweight SVG/CSS charts for the Visitor insights page — no chart library.

export function Card({ title, icon, action, sub, children, className = '', pad = true, tone = ACCENT }) {
  return (
    <div className={`glass-card min-w-0 ${pad ? 'p-4 sm:p-5' : ''} ${className}`}>
      <div className={`flex items-start justify-between gap-2 flex-wrap ${pad ? 'mb-3.5' : 'px-4 sm:px-5 pt-4 pb-3'}`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {icon && <span className="flex-shrink-0" style={{ color: tone }}>{icon}</span>}
            <h4 className="text-[13px] font-semibold text-[#101828] tracking-tight">{title}</h4>
          </div>
          {sub && <p className="text-[11.5px] text-[#98A2B3] mt-0.5">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Empty({ children = 'No data for this period yet.' }) {
  return <p className="text-[12px] text-[#98A2B3] py-6 text-center">{children}</p>;
}

// Change vs the previous period. `invert` for metrics where down is good.
export function Delta({ cur, prev, invert }) {
  const d = delta(cur, prev);
  if (d === null) return <span className="text-[10.5px] font-semibold text-emerald-600">new</span>;
  if (Math.abs(d) < 0.5) {
    return <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#98A2B3]"><Minus size={10} />0%</span>;
  }
  const good = invert ? d < 0 : d > 0;
  const Icon = d > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold px-1.5 py-px rounded-full ${good ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'}`}>
      <Icon size={11} />{Math.abs(d).toFixed(Math.abs(d) < 10 ? 1 : 0)}%
    </span>
  );
}

export function Sparkline({ values, color = ACCENT }) {
  if (!values || values.length < 2) return <div className="h-7" />;
  const w = 120, h = 28;
  const max = Math.max(...values, 1);
  const step = w / (values.length - 1);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-7" preserveAspectRatio="none" aria-hidden>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={color} opacity={0.1} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Tints for KPI / stat tiles: [icon bg, icon fg, accent bar].
export const TONES = {
  emerald: ['#ECFDF3', '#047857', '#10B981'],
  sky: ['#F0F9FF', '#0369A1', '#0EA5E9'],
  violet: ['#F5F3FF', '#6D28D9', '#8B5CF6'],
  amber: ['#FFFBEB', '#B45309', '#F59E0B'],
  rose: ['#FFF1F2', '#BE123C', '#F43F5E'],
  pink: ['#FDF2F8', '#BE185D', '#EC4899'],
  teal: ['#F0FDFA', '#0F766E', '#14B8A6'],
  indigo: ['#EEF2FF', '#4338CA', '#6366F1'],
  orange: ['#FFF7ED', '#C2410C', '#F97316'],
  slate: ['#F8FAFC', '#475569', '#94A3B8'],
  red: ['#FEF2F2', '#B91C1C', '#EF4444'],
};

export function Kpi({ label, value, icon, tone = 'emerald', cur, prev, invert, spark, hint }) {
  const [bg, fg, bar] = TONES[tone] || TONES.emerald;
  return (
    <div className="stat-card !p-4 flex flex-col gap-1.5 min-w-0" title={hint}>
      <span className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: bar }} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-medium text-[#475467] truncate">{label}</p>
        <span className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: bg, color: fg }}>{icon}</span>
      </div>
      <p className="text-[22px] font-semibold tracking-tight text-[#101828] leading-none truncate tabular-nums">{value}</p>
      <div className="flex items-center gap-1.5 text-[10.5px] text-[#98A2B3]">
        <Delta cur={cur} prev={prev} invert={invert} /><span>vs previous period</span>
      </div>
      {spark && <Sparkline values={spark} color={bar} />}
    </div>
  );
}

export function Stat({ label, value, sub, icon, tone = 'emerald' }) {
  const [bg, fg] = TONES[tone] || TONES.emerald;
  return (
    <div className="glass-card p-3.5 flex items-center gap-3 min-w-0" style={{ background: `linear-gradient(135deg, ${bg} 0%, #FFFFFF 70%)` }}>
      <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#fff', color: fg, boxShadow: `inset 0 0 0 1px ${bg}` }}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[19px] font-semibold text-[#101828] leading-tight truncate tabular-nums">{value}</p>
        <p className="text-[11.5px] text-[#475467] truncate">{label}</p>
        {sub && <p className="text-[10.5px] text-[#98A2B3] truncate">{sub}</p>}
      </div>
    </div>
  );
}

export const SERIES = [
  { key: 'pageviews', label: 'Pageviews', color: '#059669' },
  { key: 'sessions', label: 'Sessions', color: '#0EA5E9' },
  { key: 'visitors', label: 'Visitors', color: '#8B5CF6' },
  { key: 'newVisitors', label: 'New visitors', color: '#F59E0B' },
  { key: 'mobile', label: 'Mobile', color: '#64748B' },
  { key: 'ctaClicks', label: 'CTA clicks', color: '#EC4899' },
  { key: 'getStarted', label: 'Get-started picks', color: '#F97316' },
  { key: 'signUps', label: 'Sign-ups', color: '#047857' },
  { key: 'demos', label: 'Demos booked', color: '#6366F1' },
  { key: 'contacts', label: 'Contact forms', color: '#14B8A6' },
  { key: 'blogReads', label: 'Blog reads', color: '#A855F7' },
];

// Multi-line traffic chart with a hover read-out. Pure SVG.
export function TrafficChart({ data, unit, active }) {
  const [hover, setHover] = useState(null);
  if (!data.length) return <Empty />;
  const W = 1000, H = 240, PAD = 8;
  const lines = SERIES.filter((s) => active.includes(s.key));
  const max = Math.max(1, ...data.flatMap((d) => lines.map((l) => d[l.key] || 0)));
  const niceMax = (() => {
    const p = Math.pow(10, Math.floor(Math.log10(max)));
    return Math.ceil(max / p) * p;
  })();
  const x = (i) => (data.length === 1 ? W / 2 : (i / (data.length - 1)) * W);
  const y = (v) => H - PAD - ((v || 0) / niceMax) * (H - PAD * 2);
  const spansDays = unit === 'hour' && data[0].t.slice(0, 10) !== data[data.length - 1].t.slice(0, 10);
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const hp = hover != null ? data[hover] : null;

  return (
    <div className="relative">
      <div className="flex">
        <div className="flex flex-col justify-between text-[10px] text-[#98A2B3] pr-2 py-1 h-56 text-right w-10 flex-shrink-0 tabular-nums">
          {[1, 0.75, 0.5, 0.25, 0].map((f) => <span key={f}>{nf(Math.round(niceMax * f))}</span>)}
        </div>
        <div className="relative flex-1 h-56" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <line key={f} x1={0} x2={W} y1={y(niceMax * f)} y2={y(niceMax * f)} stroke="#F2F4F7" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {lines.map((l, li) => {
              const d = data.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[l.key]).toFixed(1)}`).join(' ');
              return (
                <g key={l.key}>
                  {li === 0 && <path d={`${d} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill={l.color} opacity={0.08} />}
                  <path d={d} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
            {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="#CBD5E1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          </svg>
          {hover != null && lines.map((l) => (
            <span key={l.key} className="absolute w-2.5 h-2.5 rounded-full border-2 border-white shadow -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover][l.key]) / H) * 100}%`, background: l.color }} />
          ))}
          <div className="absolute inset-0 flex">
            {data.map((_, i) => <div key={i} className="flex-1 h-full" onMouseEnter={() => setHover(i)} />)}
          </div>
          {hp && (
            <div className="absolute top-2 z-10 bg-[#0B1220] text-white rounded-xl px-3 py-2 text-[11px] shadow-lg pointer-events-none min-w-[150px]"
              style={hover > data.length / 2 ? { right: `${100 - (x(hover) / W) * 100 + 2}%` } : { left: `${(x(hover) / W) * 100 + 2}%` }}>
              <p className="font-semibold mb-1">{bucketLabel(hp.t, unit, true)}{unit === 'day' ? '' : ' WAT'}</p>
              {SERIES.filter((s) => active.includes(s.key) || s.key === 'signUps' || s.key === 'demos').map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                  <span className="font-semibold tabular-nums">{nf(hp[s.key])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex pl-10 mt-1.5 text-[10px] text-[#98A2B3]">
        {data.map((p, i) => (
          <span key={p.t} className="flex-1 text-center truncate">
            {i % labelEvery === 0 ? bucketLabel(p.t, unit, spansDays && p.t.endsWith('T00')) : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

// Horizontal bar list: label, value and a share bar.
export function BarList({ rows, format = nf, color = 'rgba(5,150,105,0.10)', empty, max }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.key} onClick={r.onClick}
          className={`relative flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg ${r.onClick ? 'cursor-pointer hover:bg-[#F9FAFB]' : ''}`}>
          <div className="absolute inset-y-0 left-0 rounded-lg" style={{ width: `${Math.max(2, (r.value / top) * 100)}%`, background: color }} />
          <div className="relative min-w-0 flex-1 text-[12px] text-[#344054] truncate">{r.label}</div>
          <div className="relative flex items-baseline gap-2 flex-shrink-0">
            {r.sub && <span className="text-[10.5px] text-[#98A2B3]">{r.sub}</span>}
            <span className="text-[12px] font-semibold text-[#101828] tabular-nums">{format(r.value)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// Stacked split bar for 2–7 segments (devices, new vs returning…).
const SPLIT_COLORS = ['#059669', '#0EA5E9', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#94A3B8'];
export function SplitBar({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <Empty />;
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden bg-[#F2F4F7]">
        {parts.map((p, i) => p.value > 0 && (
          <div key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} title={`${p.label}: ${nf(p.value)}`} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {parts.map((p, i) => (
          <div key={p.label} className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} />
            {p.icon}
            <span className="text-[12px] text-[#475467] truncate capitalize">{p.label}</span>
            <span className="ml-auto text-[12px] font-semibold text-[#101828] tabular-nums">{pctFmt((p.value / total) * 100)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const FUNNEL_COLORS = ['#10B981', '#0EA5E9', '#F59E0B', '#047857', '#6366F1'];
export function Funnel({ steps }) {
  const top = steps[0]?.sessions || 0;
  if (!top) return <Empty />;
  return (
    <div className="space-y-3">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].sessions : s.sessions;
        const ofTop = (s.sessions / top) * 100;
        const drop = i && prev ? 100 - (s.sessions / prev) * 100 : 0;
        return (
          <div key={s.step}>
            <div className="flex items-center justify-between text-[12px] mb-1">
              <span className="text-[#344054] font-medium">{s.step}</span>
              <span className="flex items-baseline gap-2">
                {i > 0 && <span className="text-[10.5px] text-red-500">−{Math.max(0, drop).toFixed(0)}%</span>}
                <span className="font-semibold text-[#101828] tabular-nums">{nf(s.sessions)}</span>
                <span className="text-[10.5px] text-[#98A2B3] w-10 text-right">{pctFmt(ofTop)}</span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#F2F4F7] overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${Math.max(1, ofTop)}%`, background: FUNNEL_COLORS[i % FUNNEL_COLORS.length] }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function Heatmap({ grid, unit = 'pageviews', format = nf }) {
  const max = Math.max(1, ...grid.flat());
  if (!grid.flat().some(Boolean)) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[520px]">
        {grid.map((row, d) => (
          <div key={d} className="flex items-center gap-[3px] mb-[3px]">
            <span className="w-8 text-[10px] text-[#98A2B3] flex-shrink-0">{DAYS[d]}</span>
            {row.map((v, h) => (
              <div key={h} className="flex-1 aspect-square rounded-[3px]"
                style={{ background: v ? `rgba(5,150,105,${0.12 + (v / max) * 0.88})` : '#F2F4F7' }}
                title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 WAT — ${format(v)} ${unit}`} />
            ))}
          </div>
        ))}
        <div className="flex gap-[3px] pl-8">
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="flex-1 text-[9px] text-[#98A2B3] text-center">{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Vertical bars (per-minute live traffic, distributions).
export function Columns({ data, height = 'h-28', showLabels = true, every = 1, color = ACCENT }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div className={`flex items-end gap-1 ${height}`}>
        {data.map((d) => (
          <div key={d.label} className="flex-1 h-full flex flex-col justify-end group relative">
            <div className="w-full rounded-t opacity-80 group-hover:opacity-100 transition-opacity" style={{ height: `${d.value ? Math.max(4, (d.value / max) * 100) : 0}%`, background: color }} />
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-[#344054] opacity-0 group-hover:opacity-100 whitespace-nowrap">{nf(d.value)}</span>
          </div>
        ))}
      </div>
      {showLabels && (
        <div className="flex gap-1 mt-1">
          {data.map((d, i) => <span key={d.label} className="flex-1 text-[9px] text-[#98A2B3] text-center truncate">{i % every === 0 ? d.label : ''}</span>)}
        </div>
      )}
    </div>
  );
}
