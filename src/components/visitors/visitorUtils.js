// Shared constants + formatters for the Visitor insights page
// (pages/Visitors.jsx). All dates are shown in Lagos time (WAT).

export const SITE = 'https://area-connector.com';
export const ACCENT = '#059669';
export const TZ = 'Africa/Lagos';

export const nf = (n) => (Number(n) || 0).toLocaleString('en-GB');
export const pctFmt = (n) => `${(Number(n) || 0).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`;
export const secs = (ms) => (ms ? `${((Number(ms) || 0) / 1000).toFixed(ms < 10000 ? 1 : 0)}s` : '—');

export function dur(ms) {
  const s = Math.round((Number(ms) || 0) / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

export function ago(iso) {
  if (!iso) return '—';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const timeOnly = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
export const dateOnly = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// "YYYY-MM-DD" for today in Lagos (date inputs).
export const lagosDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Bucket keys from the API: "2026-12-01" (day) or "2026-12-01T14" (hour, Lagos time).
export function bucketLabel(key, unit, withDay = false) {
  const [date, hour] = key.split('T');
  const [, m, d] = date.split('-');
  const day = `${Number(d)} ${MONTHS[Number(m) - 1]}`;
  if (unit === 'hour') return withDay ? `${day}, ${hour}:00` : `${hour}:00`;
  return day;
}

let regionNames = null;
let langNames = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
  langNames = new Intl.DisplayNames(['en'], { type: 'language' });
} catch { /* older browsers: fall back to codes */ }

export function countryName(code) {
  if (!code || code === 'Unknown') return 'Unknown';
  try { return regionNames?.of(code) || code; } catch { return code; }
}
export function flag(code) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
export function languageName(tag) {
  if (!tag || tag === 'Unknown') return 'Unknown';
  try { return langNames?.of(tag) || tag; } catch { return tag; }
}

export const shortId = (id) => (id ? String(id).replace(/^(ip|sv)-/, '').replace(/-/g, '').slice(0, 8) : '—');

export const CHANNEL_TONE = {
  'Organic search': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paid: 'bg-amber-50 text-amber-700 border-amber-200',
  Social: 'bg-pink-50 text-pink-700 border-pink-200',
  Email: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Referral: 'bg-sky-50 text-sky-700 border-sky-200',
  Direct: 'bg-slate-50 text-slate-600 border-slate-200',
  Internal: 'bg-slate-50 text-slate-500 border-slate-200',
};

export const CHANNELS = ['Direct', 'Organic search', 'Paid', 'Social', 'Email', 'Referral', 'Internal'];

export const SITE_TYPE_LABEL = {
  estate: 'Estates', university: 'Universities', school: 'Schools', hotel: 'Hotels', industrial: 'Industrial sites', hospital: 'Hospitals',
};

// Percentage change vs the previous period; null when there's no baseline.
export function delta(cur, prev) {
  if (!prev) return cur ? null : 0;
  return ((cur - prev) / prev) * 100;
}

export const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadCsv(filename, head, rows) {
  const body = [head.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([body], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}

export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
