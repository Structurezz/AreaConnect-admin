import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  RefreshCw, Users, Eye, Layers, Timer, LogOut, UserPlus, Activity, Radio, Search, Download, BookOpen, Globe, Link2,
  Megaphone, Monitor, Languages, MapPin, Filter, ChevronLeft, ChevronRight, AlertTriangle, BarChart3, Clock, Flame, X,
  Gauge, Cpu, GitBranch, Repeat, LayoutGrid, Wifi, Smartphone, ArrowRight, MousePointerClick, CalendarCheck, Building2,
  Target, Send, Rocket, Tag, Store, ShieldAlert, Info,
} from 'lucide-react';
import { visitorsAPI } from '../api';
import Spinner from '../components/ui/Spinner';
import {
  BarList, Card, Columns, Empty, Funnel, Heatmap, Kpi, SERIES, SplitBar, Stat, TrafficChart,
} from '../components/visitors/VisitorCharts';
import SessionDrawer, { ChannelBadge, DeviceIcon, EVENT_UI, eventLabel } from '../components/visitors/SessionDrawer';
import {
  CHANNELS, SITE, SITE_TYPE_LABEL, ago, countryName, dateTime, downloadCsv, dur, errMsg, flag, languageName, lagosDate, nf, pctFmt, secs, shortId,
} from '../components/visitors/visitorUtils';

const TABS = [
  { key: 'overview', label: 'Overview', icon: <BarChart3 size={14} /> },
  { key: 'live', label: 'Live', icon: <Radio size={14} /> },
  { key: 'sessions', label: 'Sessions', icon: <Layers size={14} /> },
  { key: 'content', label: 'Pages & blog', icon: <BookOpen size={14} /> },
  { key: 'conversions', label: 'Conversions', icon: <Target size={14} /> },
  { key: 'acquisition', label: 'Acquisition', icon: <Megaphone size={14} /> },
  { key: 'audience', label: 'Audience', icon: <Globe size={14} /> },
  { key: 'tech', label: 'Tech & speed', icon: <Gauge size={14} /> },
];

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '24h', label: '24h' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '90 days' },
  { key: '12m', label: '12 months' },
  { key: 'custom', label: 'Custom' },
];

const LINK = 'text-[12px] font-semibold text-[#059669] hover:underline';

// Table cell helpers
const Th = ({ children, right }) => (
  <th className={`px-3 py-2.5 text-[10.5px] font-semibold text-[#98A2B3] uppercase tracking-wider whitespace-nowrap bg-white ${right ? 'text-right' : 'text-left'}`}>{children}</th>
);
const Td = ({ children, right, className = '', title }) => (
  <td title={title} className={`px-3 py-2.5 text-[12px] text-[#344054] whitespace-nowrap ${right ? 'text-right tabular-nums' : ''} ${className}`}>{children}</td>
);
const ShareBar = ({ pct, color = '#059669' }) => (
  <span className="inline-flex items-center gap-1.5 justify-end">
    <span className="w-12 h-1.5 rounded-full bg-[#F2F4F7] overflow-hidden"><span className="block h-full" style={{ width: `${Math.min(100, pct || 0)}%`, background: color }} /></span>
    {pctFmt(pct)}
  </span>
);
const CsvButton = ({ onClick }) => (
  <button onClick={onClick} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#475467] hover:text-[#059669]">
    <Download size={12} /> CSV
  </button>
);
const PageLink = ({ path, title }) => (
  <>
    <a href={`${SITE}${path}`} target="_blank" rel="noreferrer" className="text-[#101828] hover:text-[#059669] truncate block">{path}</a>
    {title && <span className="text-[10.5px] text-[#98A2B3] truncate block">{title}</span>}
  </>
);
const Table = ({ children, max }) => (
  <div className={`overflow-x-auto -mx-4 sm:-mx-5 ${max ? `${max} overflow-y-auto` : ''}`}>
    <table className="w-full">{children}</table>
  </div>
);
const THead = ({ children }) => <thead className="border-b border-[#F2F4F7] sticky top-0 z-[1]"><tr>{children}</tr></thead>;
const TBody = ({ children }) => <tbody className="divide-y divide-[#F2F4F7]">{children}</tbody>;

// Breakdown table used across Acquisition / Audience / Conversions / landing pages.
function BreakdownTable({ rows, label, render, onRow }) {
  if (!rows.length) return <Empty />;
  return (
    <Table>
      <THead>
        <Th>{label}</Th><Th right>Sessions</Th><Th right>Share</Th><Th right>Visitors</Th><Th right>New</Th><Th right>Pages/sess</Th>
        <Th right>Bounce</Th><Th right>Avg time</Th><Th right>CTA</Th><Th right>Sign-ups + demos</Th><Th right>Conv.</Th><Th right>Leads</Th>
      </THead>
      <TBody>
        {rows.map((r) => (
          <tr key={r.key} onClick={onRow ? () => onRow(r.key) : undefined} className={onRow ? 'cursor-pointer hover:bg-[#F9FAFB]' : ''}>
            <Td className="max-w-[260px] truncate" title={r.key}>{render ? render(r.key) : r.key}</Td>
            <Td right>{nf(r.sessions)}</Td>
            <Td right><ShareBar pct={r.share} /></Td>
            <Td right>{nf(r.visitors)}</Td>
            <Td right>{pctFmt(r.newRate)}</Td>
            <Td right>{r.sessions ? (r.pageviews / r.sessions).toFixed(1) : '0'}</Td>
            <Td right>{pctFmt(r.bounceRate)}</Td>
            <Td right>{dur(r.avgSessionMs)}</Td>
            <Td right>{pctFmt(r.ctaRate)}</Td>
            <Td right>{r.conversions ? <span className="font-semibold text-emerald-700">{nf(r.conversions)}</span> : '—'}</Td>
            <Td right>{pctFmt(r.conversionRate)}</Td>
            <Td right>{r.leads ? nf(r.leads) : '—'}</Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}

const breakdownCsv = (name, label, rows) =>
  downloadCsv(`${name}.csv`, [label, 'Sessions', 'Share %', 'Visitors', 'New %', 'Pageviews', 'Bounce %', 'Avg session (s)', 'CTA %', 'Sign-ups + demos', 'Conversion %', 'Leads'],
    rows.map((r) => [r.key, r.sessions, r.share, r.visitors, r.newRate, r.pageviews, r.bounceRate, Math.round(r.avgSessionMs / 1000), r.ctaRate, r.conversions, r.conversionRate, r.leads]));

function SpeedTable({ rows, label, render }) {
  if (!rows.length) return <Empty>No timing samples yet.</Empty>;
  const tone = (ms) => (ms <= 2500 ? 'text-emerald-600' : ms <= 4000 ? 'text-amber-600' : 'text-red-500');
  return (
    <Table>
      <THead><Th>{label}</Th><Th right>Loads</Th><Th right>Median</Th><Th right>p75</Th><Th right>p95</Th><Th right>First byte</Th></THead>
      <TBody>
        {rows.map((r) => (
          <tr key={r.key}>
            <Td className="max-w-[240px] truncate">{render ? render(r.key) : r.key}</Td>
            <Td right>{nf(r.samples)}</Td>
            <Td right><span className={`font-semibold ${tone(r.medianMs)}`}>{secs(r.medianMs)}</span></Td>
            <Td right><span className={tone(r.p75Ms)}>{secs(r.p75Ms)}</span></Td>
            <Td right><span className={tone(r.p95Ms)}>{secs(r.p95Ms)}</span></Td>
            <Td right>{secs(r.ttfbMs)}</Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}

function FlowList({ rows }) {
  if (!rows.length) return <Empty>Not enough multi-page sessions yet.</Empty>;
  const top = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div className="space-y-1 max-h-[420px] overflow-y-auto">
      {rows.map((r) => (
        <div key={`${r.from}>${r.to}`} className="relative flex items-center gap-2 px-2.5 py-1.5 rounded-lg">
          <div className="absolute inset-y-0 left-0 rounded-lg bg-emerald-50" style={{ width: `${Math.max(2, (r.count / top) * 100)}%` }} />
          <span className="relative text-[12px] text-[#344054] truncate max-w-[42%]" title={r.from}>{r.from}</span>
          <ArrowRight size={11} className="relative text-[#98A2B3] flex-shrink-0" />
          <span className="relative text-[12px] text-[#344054] truncate flex-1" title={r.to}>{r.to}</span>
          <span className="relative text-[12px] font-semibold text-[#101828] tabular-nums">{nf(r.count)}</span>
        </div>
      ))}
    </div>
  );
}

// Outcome chips for a session row.
const Chip = ({ className, icon, children }) => (
  <span className={`inline-flex items-center gap-1 px-1.5 py-px rounded-full text-[10px] font-semibold ${className}`}>{icon}{children}</span>
);
function Outcomes({ s }) {
  const none = !s.signUps && !s.demos && !s.contacts && !s.ctas && !s.gsStarts && !s.plans && !s.blogReads && !s.outbound && !s.newsletter;
  return (
    <div className="flex gap-1 flex-wrap max-w-[220px]">
      {s.signUps > 0 && <Chip className="bg-emerald-100 text-emerald-700" icon={<UserPlus size={10} />}>Sign-up</Chip>}
      {s.demos > 0 && <Chip className="bg-indigo-100 text-indigo-700" icon={<CalendarCheck size={10} />}>Demo</Chip>}
      {s.contacts > 0 && <Chip className="bg-teal-100 text-teal-700" icon={<Send size={10} />}>Contact</Chip>}
      {!s.signUps && s.gsStarts > 0 && <Chip className="bg-orange-100 text-orange-700" icon={<Rocket size={10} />}>Picked type</Chip>}
      {s.plans > 0 && <Chip className="bg-amber-100 text-amber-700" icon={<Tag size={10} />}>Plan</Chip>}
      {s.ctas > 0 && <Chip className="bg-pink-100 text-pink-700" icon={<MousePointerClick size={10} />}>{s.ctas}</Chip>}
      {s.blogReads > 0 && <Chip className="bg-violet-100 text-violet-700" icon={<BookOpen size={10} />}>{s.blogReads}</Chip>}
      {s.outbound > 0 && <Chip className="bg-slate-100 text-slate-600" icon={<Store size={10} />}>{s.outbound}</Chip>}
      {none && s.pageviews === 1 && <span className="text-[10.5px] text-[#98A2B3]">Bounced</span>}
    </div>
  );
}

// ── Sessions tab ─────────────────────────────────────────────────────────────
const EMPTY_FILTERS = {
  q: '', device: '', channel: '', country: '', browser: '', os: '', visitorType: '', outcome: '',
  minPages: '', sort: 'recent', visitorId: '', landing: '', path: '',
};

const Select = ({ value, onChange, options }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className="input-field !w-auto !py-1.5 !text-[12px]">
    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
  </select>
);

const OUTCOMES = [
  ['', 'Any outcome'], ['converted', 'Signed up or booked a demo'], ['signedUp', 'Continued to sign-up'], ['demo', 'Booked a demo'],
  ['contact', 'Sent the contact form'], ['lead', 'Any lead (incl. contact & newsletter)'], ['startedGs', 'Picked a site type'],
  ['getStarted', 'Opened get-started'], ['cta', 'Clicked a CTA'], ['plan', 'Chose a pricing plan'], ['pricing', 'Viewed pricing'],
  ['intent', 'Viewed pricing / solution / product'], ['article', 'Opened a blog article'], ['blogRead', 'Read 60%+ of an article'],
  ['outbound', 'App store / WhatsApp / email / outbound'], ['newsletter', 'Subscribed to the blog'],
  ['engaged', 'Engaged (2+ pages or 10s+)'], ['bounced', 'Bounced (1 page)'],
];

function SessionsTab({ rangeQuery, filters, setFilters, countries, browsers, osList, onOpen, reloadKey }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(filters.q);
  const [exporting, setExporting] = useState(false);
  const limit = 25;

  const qs = useMemo(() => {
    const p = new URLSearchParams(rangeQuery);
    Object.entries(filters).forEach(([k, v]) => { if (v) p.set(k, v); });
    return p.toString();
  }, [rangeQuery, filters]);

  useEffect(() => { setPage(1); }, [qs]);
  useEffect(() => { setQ(filters.q); }, [filters.q]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const p = new URLSearchParams(qs);
    p.set('page', String(page));
    p.set('limit', String(limit));
    visitorsAPI.sessions(p.toString())
      .then((r) => { if (!cancelled) { setRows(r.data); setTotal(r.total); } })
      .catch((e) => { if (!cancelled) toast.error(errMsg(e) || "Couldn't load sessions"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [qs, page, reloadKey]);

  const set = (k) => (v) => setFilters({ ...filters, [k]: v });
  const pages = Math.max(1, Math.ceil(total / limit));
  const active = Object.entries(filters).filter(([k, v]) => v && k !== 'sort').length;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const p = new URLSearchParams(qs);
      p.set('limit', '2000');
      const r = await visitorsAPI.sessions(p.toString());
      downloadCsv(`visitor-sessions-${lagosDate()}.csv`,
        ['Started (UTC)', 'Session', 'Visitor', 'New visitor', 'Duration (s)', 'Pages', 'Max scroll %', 'Landing', 'Exit',
          'Channel', 'Referrer', 'UTM source', 'UTM medium', 'UTM campaign', 'Device', 'Model', 'OS', 'Browser', 'Screen', 'Window', 'Network',
          'Country', 'City', 'VPN', 'Timezone', 'Language', 'Network ID', 'CTA clicks', 'Site type picks', 'Plan clicks', 'Sign-ups', 'Demos', 'Contact forms', 'Blog reads', 'Outbound'],
        r.data.map((s) => [
          new Date(s.start).toISOString(), s.sessionId, s.visitorId, s.tracked ? (s.isNew ? 'yes' : 'no') : '', Math.round(s.durationMs / 1000), s.pageviews, s.maxScroll,
          s.landingPath || s.landing, s.exit, s.channel, s.refHost, s.utm?.source, s.utm?.medium, s.utm?.campaign, s.device?.type, s.device?.model,
          [s.device?.os, s.device?.osVersion].filter(Boolean).join(' '), [s.device?.browser, s.device?.browserVersion].filter(Boolean).join(' '),
          s.screen?.w ? `${s.screen.w}x${s.screen.h}` : '', s.viewport?.w ? `${s.viewport.w}x${s.viewport.h}` : '', s.net, s.country, s.city, s.vpn ? 'yes' : '',
          s.tz, s.lang, s.ipHash, s.ctas, s.gsStarts, s.plans, s.signUps, s.demos, s.contacts, s.blogReads, s.outbound,
        ]));
      if (r.total > 2000) toast(`Exported the first 2,000 of ${nf(r.total)} sessions`);
    } catch (e) {
      toast.error(errMsg(e) || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-card p-3.5 space-y-2.5">
        <div className="flex flex-wrap gap-2 items-center">
          <form onSubmit={(e) => { e.preventDefault(); set('q')(q.trim()); }} className="relative flex-1 min-w-[220px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#98A2B3]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search page, referrer, campaign, city, ISP, phone model, session or visitor id…"
              className="input-field !pl-9 !text-[12px]" />
          </form>
          <Select value={filters.sort} onChange={set('sort')} options={[['recent', 'Newest first'], ['oldest', 'Oldest first'], ['pages', 'Most pages'], ['duration', 'Longest']]} />
          <button onClick={exportCsv} disabled={exporting || !total} className="btn-outline !py-1.5 !text-[12px]">
            {exporting ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />} Export CSV
          </button>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Filter size={13} className="text-[#98A2B3]" />
          <Select value={filters.outcome} onChange={set('outcome')} options={OUTCOMES} />
          <Select value={filters.channel} onChange={set('channel')} options={[['', 'All channels'], ...CHANNELS.map((c) => [c, c])]} />
          <Select value={filters.device} onChange={set('device')} options={[['', 'All devices'], ['desktop', 'Desktop'], ['mobile', 'Mobile'], ['tablet', 'Tablet']]} />
          <Select value={filters.os} onChange={set('os')} options={[['', 'All systems'], ...osList.map((c) => [c, c])]} />
          <Select value={filters.browser} onChange={set('browser')} options={[['', 'All browsers'], ...browsers.map((c) => [c, c])]} />
          <Select value={filters.country} onChange={set('country')} options={[['', 'All countries'], ...countries.map((c) => [c, `${flag(c)} ${countryName(c)}`])]} />
          <Select value={filters.visitorType} onChange={set('visitorType')} options={[['', 'New & returning'], ['new', 'New visitors'], ['returning', 'Returning visitors']]} />
          <Select value={filters.minPages} onChange={set('minPages')} options={[['', 'Any length'], ['2', '2+ pages'], ['5', '5+ pages'], ['10', '10+ pages']]} />
          {[['visitorId', `Visitor ${shortId(filters.visitorId)}`], ['landing', `Landed on ${filters.landing}`], ['path', `Viewed ${filters.path}`]].map(([k, l]) =>
            filters[k] ? (
              <span key={k} className="badge badge-green !text-[11.5px] max-w-[260px]">
                <span className="truncate">{l}</span>
                <button onClick={() => set(k)('')}><X size={12} /></button>
              </span>
            ) : null)}
          {active > 0 && (
            <button onClick={() => setFilters(EMPTY_FILTERS)} className="text-[12px] font-semibold text-red-600 hover:underline ml-1">Clear filters</button>
          )}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#F2F4F7] flex items-center justify-between">
          <p className="text-[12px] text-[#475467]"><span className="font-semibold text-[#101828]">{nf(total)}</span> session{total === 1 ? '' : 's'} · click a row for the full journey</p>
          {loading && <RefreshCw size={13} className="animate-spin text-[#98A2B3]" />}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-[#F2F4F7]">
              <tr>
                <Th>Started</Th><Th>Visitor</Th><Th>Landing → exit</Th><Th>Source</Th><Th>Device</Th><Th>Location</Th>
                <Th right>Pages</Th><Th right>Duration</Th><Th right>Scroll</Th><Th>Outcome</Th>
              </tr>
            </thead>
            <TBody>
              {!loading && !rows.length && <tr><td colSpan={10}><Empty>No sessions match these filters.</Empty></td></tr>}
              {rows.map((s) => (
                <tr key={s.sessionId} onClick={() => onOpen(s.sessionId)} className="cursor-pointer hover:bg-[#F9FAFB]">
                  <Td><span className="font-medium text-[#101828]">{dateTime(s.start)}</span><br /><span className="text-[10.5px] text-[#98A2B3]">{ago(s.end)}</span></Td>
                  <Td>
                    <span className="text-[#475467]">Visitor</span> <span className="font-mono text-[10.5px] text-[#98A2B3]">{shortId(s.visitorId)}</span><br />
                    {s.tracked
                      ? <span className={`text-[10.5px] font-semibold ${s.isNew ? 'text-amber-600' : 'text-violet-600'}`}>{s.isNew ? 'New' : 'Returning'}</span>
                      : <span className="text-[10.5px] text-[#98A2B3]">Old beacon</span>}
                  </Td>
                  <Td className="max-w-[240px]" title={`${s.landingPath || s.landing} → ${s.exit}`}>
                    <p className="truncate text-[#101828]">{s.landingPath || s.landing}</p>
                    {s.pageviews > 1 && <p className="truncate text-[10.5px] text-[#98A2B3]">→ {s.exit}</p>}
                  </Td>
                  <Td>
                    <ChannelBadge channel={s.channel} />
                    {(s.refHost || s.utm?.campaign) && <p className="text-[10.5px] text-[#98A2B3] mt-0.5 max-w-[140px] truncate">{s.utm?.campaign || s.refHost}</p>}
                  </Td>
                  <Td>
                    <span className="inline-flex items-center gap-1 text-[#475467]"><DeviceIcon type={s.device?.type} />{s.device?.browser}</span><br />
                    <span className="text-[10.5px] text-[#98A2B3]">{s.device?.model || s.device?.os}{s.net ? ` · ${s.net}` : ''}</span>
                  </Td>
                  <Td>
                    {flag(s.country)} <span className="text-[#475467]">{s.city || s.country || '—'}</span>
                    {s.vpn && <span className="ml-1 text-amber-600" title="VPN / datacenter IP"><ShieldAlert size={11} className="inline" /></span>}
                  </Td>
                  <Td right>{nf(s.pageviews)}</Td>
                  <Td right>{dur(s.durationMs)}</Td>
                  <Td right>{s.maxScroll ? `${s.maxScroll}%` : '—'}</Td>
                  <Td><Outcomes s={s} /></Td>
                </tr>
              ))}
            </TBody>
          </table>
        </div>
        {pages > 1 && (
          <div className="px-4 py-3 border-t border-[#F2F4F7] flex items-center justify-between text-[12px] text-[#475467]">
            <span>Page {page} of {nf(pages)}</span>
            <div className="flex gap-1">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline !p-1.5"><ChevronLeft size={14} /></button>
              <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline !p-1.5"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Live tab ─────────────────────────────────────────────────────────────────
const vsYesterday = (now, then) => {
  if (!then) return now ? 'first visits since yesterday' : 'same as yesterday';
  const d = Math.round(((now - then) / then) * 100);
  return `${d >= 0 ? '+' : ''}${d}% vs this time yesterday`;
};

function LiveTab({ live, onOpen }) {
  if (!live) return <Spinner size={28} />;
  const dev = live.byDevice;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl p-5 text-white flex flex-col justify-between min-h-[176px]" style={{ background: 'linear-gradient(135deg,#064E3B 0%,#0B1220 70%)' }}>
          <div className="flex items-center gap-2 text-[12px] text-white/60">
            <span className="relative flex w-2.5 h-2.5"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex rounded-full w-2.5 h-2.5 bg-emerald-500" /></span>
            Online now · active in the last {Math.round(live.windowMs / 60000)} minutes
          </div>
          <p className="text-[56px] font-bold leading-none my-3 tabular-nums">{nf(live.onlineNow)}</p>
          <div className="grid grid-cols-4 gap-2 text-[11px]">
            <div><p className="text-white/40">Desktop</p><p className="font-semibold">{nf(dev.desktop || 0)}</p></div>
            <div><p className="text-white/40">Mobile</p><p className="font-semibold">{nf(dev.mobile || 0)}</p></div>
            <div><p className="text-white/40">Tablet</p><p className="font-semibold">{nf(dev.tablet || 0)}</p></div>
            <div><p className="text-white/40">Converted</p><p className="font-semibold">{nf(live.converted)}</p></div>
          </div>
        </div>
        <Card title="Pageviews per minute" icon={<Activity size={14} />} sub="Last 30 minutes (WAT)" className="lg:col-span-2">
          <Columns data={live.perMinute.map((m) => ({ label: m.t, value: m.pageviews }))} every={5} />
        </Card>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3">
        <Stat label="Sessions today" value={nf(live.today.sessions)} sub={vsYesterday(live.today.sessions, live.yesterdaySoFar.sessions)} icon={<Users size={15} />} tone="sky" />
        <Stat label="Pageviews today" value={nf(live.today.pageviews)} sub={vsYesterday(live.today.pageviews, live.yesterdaySoFar.pageviews)} icon={<Eye size={15} />} tone="emerald" />
        <Stat label="CTA clicks today" value={nf(live.today.ctaClicks)} icon={<MousePointerClick size={15} />} tone="pink" />
        <Stat label="Site types picked" value={nf(live.today.getStarted)} icon={<Rocket size={15} />} tone="orange" />
        <Stat label="Sign-ups today" value={nf(live.today.signUps)} icon={<UserPlus size={15} />} tone="emerald" />
        <Stat label="Demos booked today" value={nf(live.today.demos)} icon={<CalendarCheck size={15} />} tone="indigo" />
        <Stat label="On get-started now" value={nf(live.onGetStarted)} sub={`${nf(live.onPricing)} on pricing`} icon={<Target size={15} />} tone="amber" />
        <Stat label="Contact forms today" value={nf(live.today.contacts)} sub={`${nf(live.onContact)} on contact now`} icon={<Send size={15} />} tone="teal" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card title="Who's on the site" icon={<Radio size={14} />} className="xl:col-span-2" pad={false}>
          {!live.visitors.length ? <Empty>Nobody is browsing right now.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-y border-[#F2F4F7]">
                  <tr><Th>Visitor</Th><Th>Current page</Th><Th right>On page</Th><Th right>Scroll</Th><Th right>Pages</Th><Th right>Session</Th><Th>Source</Th><Th>Device</Th></tr>
                </thead>
                <TBody>
                  {live.visitors.map((v) => (
                    <tr key={v.sessionId} onClick={() => onOpen(v.sessionId)} className="cursor-pointer hover:bg-[#F9FAFB]">
                      <Td>
                        <span className="mr-1">{flag(v.country)}</span>
                        <span className="text-[#475467]">{v.isNew ? 'New visitor' : 'Returning'} <span className="font-mono text-[10.5px] text-[#98A2B3]">{shortId(v.visitorId)}</span></span>
                        {v.signUps > 0 ? <span className="ml-1.5 badge badge-green !text-[9.5px]">SIGN-UP</span>
                          : v.demos > 0 ? <span className="ml-1.5 badge badge-blue !text-[9.5px]">DEMO</span>
                            : v.ctas > 0 ? <span className="ml-1.5 badge badge-gold !text-[9.5px]">CTA {v.ctas}</span> : null}
                        {v.city && <p className="text-[10.5px] text-[#98A2B3]">{v.city}</p>}
                      </Td>
                      <Td className="max-w-[260px]" title={v.path}>
                        <p className="truncate text-[#101828]">{v.title || v.path}</p>
                        <p className="truncate text-[10.5px] text-[#98A2B3]">{v.path}</p>
                      </Td>
                      <Td right>{dur(new Date(v.lastSeen).getTime() - new Date(v.pageEnteredAt).getTime())}</Td>
                      <Td right>{v.scrollPct ? `${v.scrollPct}%` : '—'}</Td>
                      <Td right>{nf(v.pages)}</Td>
                      <Td right>{dur(Date.now() - new Date(v.sessionStart).getTime())}</Td>
                      <Td><ChannelBadge channel={v.channel} />{v.refHost && <p className="text-[10.5px] text-[#98A2B3] mt-0.5">{v.refHost}</p>}</Td>
                      <Td><span className="inline-flex items-center gap-1 text-[#475467]"><DeviceIcon type={v.device?.type} />{v.device?.browser}</span><p className="text-[10.5px] text-[#98A2B3]">{v.device?.model || v.device?.os}</p></Td>
                    </tr>
                  ))}
                </TBody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Busiest pages now" icon={<Flame size={14} />} tone="#F97316">
            <BarList rows={live.byPage.map((p) => ({ key: p.path, label: p.path, value: p.visitors }))} empty="Quiet right now." />
          </Card>
          <Card title="Part of the site" icon={<LayoutGrid size={14} />}>
            <BarList rows={Object.entries(live.bySection).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, label: k, value: n }))} empty="Quiet right now." />
          </Card>
          <Card title="Where they came from" icon={<Megaphone size={14} />} tone="#EC4899">
            <BarList color="rgba(236,72,153,0.10)" rows={Object.entries(live.byChannel).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, label: k, value: n }))} empty="Quiet right now." />
          </Card>
          <Card title="Where they are" icon={<MapPin size={14} />} tone="#0EA5E9">
            <BarList color="rgba(14,165,233,0.10)" rows={Object.entries(live.byCountry).sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ key: c, label: <>{flag(c)} {countryName(c)}</>, value: n }))} empty="Quiet right now." />
          </Card>
        </div>
      </div>

      <Card title="Activity feed" icon={<Clock size={14} />} sub="Pageviews and actions in the last 30 minutes">
        {!live.feed.length ? <Empty>No activity in the last 30 minutes.</Empty> : (
          <div className="divide-y divide-[#F2F4F7] -mx-1">
            {live.feed.map((f) => {
              const ev = f.kind === 'event' && f.event ? EVENT_UI[f.event.name] : null;
              return (
                <button key={f._id} onClick={() => onOpen(f.sessionId)} className="w-full flex items-center gap-3 px-1 py-2 text-left hover:bg-[#F9FAFB] rounded-lg">
                  <span className="text-[10.5px] text-[#98A2B3] w-16 flex-shrink-0">{ago(f.timestamp)}</span>
                  {ev ? <span className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${ev.tone}`}>{ev.icon}</span>
                    : <span className="w-6 h-6 rounded-full bg-[#F2F4F7] text-[#98A2B3] flex items-center justify-center flex-shrink-0"><Eye size={12} /></span>}
                  <span className="text-[12px] text-[#344054] min-w-0 truncate flex-1">
                    {flag(f.country)} Visitor <span className="font-mono text-[10.5px] text-[#98A2B3]">{shortId(f.visitorId)}</span>{' '}
                    {ev ? <>{ev.verb}{eventLabel(f.event) ? <> · <span className="text-[#475467]">{eventLabel(f.event)}</span></> : null}</>
                      : <>viewed <span className="text-[#475467]">{f.title || f.path}</span></>}
                  </span>
                  <span className="text-[#D0D5DD] flex-shrink-0"><DeviceIcon type={f.device?.type} size={12} /></span>
                </button>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Visitors() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'overview';
  const setTab = (t) => setParams((p) => { p.set('tab', t); return p; }, { replace: true });

  // ?visitorId= opens that visitor's sessions over 90 days.
  const linkedVisitor = params.get('visitorId') || '';
  const [range, setRange] = useState(linkedVisitor ? '90d' : '7d');
  const todayStr = lagosDate();
  const [from, setFrom] = useState(lagosDate(new Date(Date.now() - 13 * 864e5)));
  const [to, setTo] = useState(todayStr);
  const [data, setData] = useState(null);
  const [live, setLive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [series, setSeries] = useState(['pageviews', 'sessions', 'visitors']);
  const [openSession, setOpenSession] = useState(null);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, visitorId: linkedVisitor });
  const [reloadKey, setReloadKey] = useState(0);

  const rangeQuery = range === 'custom' ? `from=${from}&to=${to}` : `range=${range}`;

  const load = useCallback(async (quiet = false, fresh = false) => {
    if (!quiet) setLoading(true);
    try {
      setData(await visitorsAPI.overview(`${rangeQuery}${fresh ? '&fresh=1' : ''}`));
      setError(null);
    } catch (e) {
      const msg = errMsg(e) || "Couldn't load visitor analytics";
      setError(msg);
      if (!quiet) toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [rangeQuery]);

  const loadLive = useCallback(async () => {
    try { setLive(await visitorsAPI.live()); } catch { /* keep last */ }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadLive(); }, [loadLive]);

  // Live data refreshes fast on the Live tab, slower elsewhere (header chip).
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = window.setInterval(loadLive, tab === 'live' ? 10_000 : 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, tab, loadLive]);
  useEffect(() => {
    if (!autoRefresh || tab === 'live') return undefined;
    const id = window.setInterval(() => load(true), 120_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, tab, load]);

  const refresh = () => { load(false, true); loadLive(); setReloadKey((k) => k + 1); };

  const openSessionsWith = (f) => {
    setFilters({ ...EMPTY_FILTERS, ...f });
    setTab('sessions');
  };

  const k = data?.kpis;
  const p = data?.prevKpis;
  const ts = data?.timeseries || [];
  const spark = (key) => ts.map((x) => x[key]);
  const countries = useMemo(() => (data?.countries || []).map((c) => c.key).filter((c) => c !== 'Unknown'), [data]);
  const browsers = useMemo(() => (data?.browsers || []).map((c) => c.key).filter((c) => c !== 'Unknown'), [data]);
  const osList = useMemo(() => (data?.os || []).map((c) => c.key).filter((c) => c !== 'Unknown'), [data]);
  const rangeLabel = range === 'custom' ? `${from} → ${to}` : RANGES.find((r) => r.key === range)?.label.toLowerCase();

  return (
    <div className="space-y-4">
      {/* Header controls */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="tabs flex-wrap">
            {RANGES.map((r) => (
              <button key={r.key} onClick={() => setRange(r.key)} className={`tab !text-[12px] !px-2.5 ${range === r.key ? 'active' : ''}`}>{r.label}</button>
            ))}
          </div>
          {range === 'custom' && (
            <div className="flex items-center gap-1.5 text-[12px]">
              <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="input-field !w-auto !py-1.5 !text-[12px]" />
              <span className="text-[#98A2B3]">to</span>
              <input type="date" value={to} min={from} max={todayStr} onChange={(e) => setTo(e.target.value)} className="input-field !w-auto !py-1.5 !text-[12px]" />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setTab('live')} className="btn-outline !py-1.5 !text-[12px]">
            <span className="relative flex w-2 h-2"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex rounded-full w-2 h-2 bg-emerald-500" /></span>
            {nf(live?.onlineNow ?? 0)} online now
          </button>
          <label className="flex items-center gap-1.5 text-[12px] text-[#475467] cursor-pointer select-none">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="accent-[#059669]" />
            Auto-refresh
          </label>
          <button onClick={refresh} className="btn-outline !py-1.5 !text-[12px]">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#E4E7EC]">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors ${tab === t.key ? 'border-[#059669] text-[#047857]' : 'border-transparent text-[#667085] hover:text-[#101828]'}`}>
            {t.icon}{t.label}
            {t.key === 'live' && live && live.onlineNow > 0 && <span className="px-1.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">{live.onlineNow}</span>}
          </button>
        ))}
      </div>

      {tab === 'live' ? (
        <LiveTab live={live} onOpen={setOpenSession} />
      ) : tab === 'sessions' ? (
        <SessionsTab rangeQuery={rangeQuery} filters={filters} setFilters={setFilters} countries={countries} browsers={browsers} osList={osList} onOpen={setOpenSession} reloadKey={reloadKey} />
      ) : loading && !data ? (
        <Spinner size={28} />
      ) : !data || !k || !p ? (
        <div className="glass-card flex flex-col items-center gap-3 py-20 text-[#98A2B3]">
          <AlertTriangle size={26} />
          <p className="text-[13px]">{error || "Couldn't load visitor analytics."}</p>
          <button onClick={() => load()} className="btn-primary">Retry</button>
        </div>
      ) : tab === 'overview' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Unique visitors" value={nf(k.visitors)} cur={k.visitors} prev={p.visitors} icon={<Users size={15} />} tone="violet" spark={spark('visitors')} />
            <Kpi label="Sessions" value={nf(k.sessions)} cur={k.sessions} prev={p.sessions} icon={<Layers size={15} />} tone="sky" spark={spark('sessions')} />
            <Kpi label="Pageviews" value={nf(k.pageviews)} cur={k.pageviews} prev={p.pageviews} icon={<Eye size={15} />} tone="emerald" spark={spark('pageviews')} />
            <Kpi label="New visitors" value={nf(k.newVisitors)} cur={k.newVisitors} prev={p.newVisitors} icon={<UserPlus size={15} />} tone="amber" spark={spark('newVisitors')} />
            <Kpi label="Avg. session length" value={dur(k.avgSessionMs)} cur={k.avgSessionMs} prev={p.avgSessionMs} icon={<Timer size={15} />} tone="indigo" />
            <Kpi label="Bounce rate" value={pctFmt(k.bounceRate)} cur={k.bounceRate} prev={p.bounceRate} invert icon={<LogOut size={15} />} tone="red" hint="Sessions that viewed a single page" />
            <Kpi label="Engaged sessions" value={pctFmt(k.engagedRate)} cur={k.engagedRate} prev={p.engagedRate} icon={<Activity size={15} />} tone="teal" hint="2+ pages, 10s+, a CTA click or a conversion" />
            <Kpi label="CTA click rate" value={pctFmt(k.ctaRate)} cur={k.ctaRate} prev={p.ctaRate} icon={<MousePointerClick size={15} />} tone="pink" hint="Sessions that clicked Get started, Book a demo or another CTA" spark={spark('ctaClicks')} />
            <Kpi label="Sign-up hand-offs" value={nf(k.signUps)} cur={k.signUps} prev={p.signUps} icon={<Rocket size={15} />} tone="orange" hint="Clicked Continue on get-started → the manager app's register page" spark={spark('signUps')} />
            <Kpi label="Sites registered" value={nf(k.dbSignUps)} cur={k.dbSignUps} prev={p.dbSignUps} icon={<Building2 size={15} />} tone="emerald" hint="From the database — self-serve sites created in the period" />
            <Kpi label="Demo calls booked" value={nf(k.dbDemos)} cur={k.dbDemos} prev={p.dbDemos} icon={<CalendarCheck size={15} />} tone="indigo" hint="From the database — demo bookings made in the period" spark={spark('demos')} />
            <Kpi label="Conversion rate" value={pctFmt(k.conversionRate)} cur={k.conversionRate} prev={p.conversionRate} icon={<Target size={15} />} tone="emerald" hint="Sessions that continued to sign-up or booked a demo" />
          </div>

          <Card title="Traffic" icon={<Activity size={14} />}
            sub={`${data.range.unit === 'hour' ? 'Hourly' : 'Daily'} · Lagos time · compared with ${dateTime(data.range.prevStart)} – ${dateTime(data.range.prevEnd)}`}
            action={
              <div className="flex flex-wrap gap-1">
                {SERIES.map((s) => {
                  const on = series.includes(s.key);
                  return (
                    <button key={s.key} onClick={() => setSeries(on ? series.filter((x) => x !== s.key) : [...series, s.key])}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${on ? 'bg-white border-[#D0D5DD] text-[#101828]' : 'border-transparent text-[#98A2B3] hover:text-[#475467]'}`}>
                      <span className="w-2 h-2 rounded-full" style={{ background: on ? s.color : '#D0D5DD' }} />{s.label}
                    </button>
                  );
                })}
              </div>
            }>
            <TrafficChart data={ts} unit={data.range.unit} active={series.length ? series : ['pageviews']} />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Conversion funnel" icon={<Target size={14} />} sub="Sessions reaching each step (events recorded by the new beacon)"
              action={<button onClick={() => setTab('conversions')} className={LINK}>Details →</button>}>
              <Funnel steps={data.funnel} />
              <div className="flex gap-3 mt-4">
                <button onClick={() => openSessionsWith({ outcome: 'getStarted' })} className={LINK}>Opened get-started →</button>
                <button onClick={() => openSessionsWith({ outcome: 'converted' })} className={`${LINK} ml-auto`}>Converted sessions →</button>
              </div>
            </Card>
            <Card title="When people visit" icon={<Clock size={14} />} sub="Pageviews by weekday and hour (Lagos time)">
              <Heatmap grid={data.heatmap} />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Busiest hours" icon={<Clock size={14} />} tone="#0EA5E9" sub="Sessions by hour of day (WAT)">
              <Columns color="#0EA5E9" data={data.hourly.map((h) => ({ label: h.label, value: h.sessions }))} every={3} />
            </Card>
            <Card title="Busiest days" icon={<BarChart3 size={14} />} tone="#8B5CF6" sub="Sessions by day of the week">
              <Columns color="#8B5CF6" data={data.weekdays.map((d) => ({ label: d.label, value: d.sessions }))} />
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card title="Devices" icon={<Monitor size={14} />}>
              <SplitBar parts={data.devices.map((d) => ({ label: d.key, value: d.sessions, icon: <span className="text-[#98A2B3]"><DeviceIcon type={d.key} size={12} /></span> }))} />
            </Card>
            <Card title="New vs returning" icon={<UserPlus size={14} />}>
              <SplitBar parts={data.visitorTypes.map((d) => ({ label: d.key, value: d.sessions }))} />
              <p className="text-[11.5px] text-[#98A2B3] mt-3">
                {nf(k.returningVisitors)} returning, {nf(k.newVisitors)} new of {nf(k.visitors)} visitors
                {k.untrackedVisitors > 0 && <> · {nf(k.untrackedVisitors)} from the old beacon (can't tell)</>}
              </p>
            </Card>
            <Card title="Top countries" icon={<MapPin size={14} />} action={<button onClick={() => setTab('audience')} className={LINK}>More →</button>}>
              <BarList color="rgba(14,165,233,0.10)" rows={data.countries.slice(0, 5).map((c) => ({ key: c.key, label: <>{flag(c.key)} {countryName(c.key)}</>, value: c.sessions, sub: pctFmt(c.share) }))} />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Top channels" icon={<Megaphone size={14} />} tone="#EC4899" action={<button onClick={() => setTab('acquisition')} className={LINK}>More →</button>}>
              <BarList color="rgba(236,72,153,0.10)" rows={data.channels.map((c) => ({ key: c.key, label: c.key, value: c.sessions, sub: c.conversions ? `${nf(c.conversions)} conv.` : pctFmt(c.share), onClick: () => openSessionsWith({ channel: c.key }) }))} />
            </Card>
            <Card title="Top pages" icon={<Eye size={14} />} action={<button onClick={() => setTab('content')} className={LINK}>More →</button>}>
              <BarList rows={data.topPages.slice(0, 8).map((x) => ({ key: x.path, label: x.path, value: x.pageviews }))} />
            </Card>
            <Card title="Parts of the site" icon={<LayoutGrid size={14} />} tone="#8B5CF6" action={<button onClick={() => setTab('content')} className={LINK}>More →</button>}>
              <BarList color="rgba(139,92,246,0.10)" rows={data.pageGroups.slice(0, 8).map((g) => ({ key: g.key, label: g.key, value: g.pageviews, sub: pctFmt(g.share) }))} />
            </Card>
          </div>
        </div>
      ) : tab === 'content' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Parts of the site" icon={<LayoutGrid size={14} />} sub="Pageviews grouped by section" className="lg:col-span-2">
              {!data.pageGroups.length ? <Empty /> : (
                <Table>
                  <THead><Th>Section</Th><Th right>Pageviews</Th><Th right>Share</Th><Th right>Distinct pages</Th><Th right>Entrances</Th><Th right>Exits</Th><Th right>Avg. time</Th></THead>
                  <TBody>
                    {data.pageGroups.map((g) => (
                      <tr key={g.key}>
                        <Td className="font-medium text-[#101828]">{g.key}</Td><Td right>{nf(g.pageviews)}</Td><Td right><ShareBar pct={g.share} /></Td>
                        <Td right>{nf(g.pages)}</Td><Td right>{nf(g.entrances)}</Td><Td right>{nf(g.exits)}</Td><Td right>{g.avgTimeMs ? dur(g.avgTimeMs) : '—'}</Td>
                      </tr>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>
            <Card title="Solution & product pages" icon={<Building2 size={14} />} tone="#0EA5E9" sub="Sessions that viewed each page · click for those sessions">
              <BarList color="rgba(14,165,233,0.10)" rows={data.intentPages.filter((x) => x.sessions).map((x) => ({
                key: x.path, label: <>{x.label} <span className="text-[#98A2B3]">{x.kind === 'Page' ? '' : `· ${x.kind}`}</span></>, value: x.sessions,
                sub: x.conversions ? `${pctFmt(x.conversionRate)} conv.` : undefined, onClick: () => openSessionsWith({ path: x.path }),
              }))} empty="No solution or product page views yet." />
            </Card>
          </div>

          <Card title="All pages" icon={<Eye size={14} />} sub="Grouped by path, top 150 by pageviews · click a page to see sessions that viewed it"
            action={<CsvButton onClick={() => downloadCsv('pages.csv', ['Page', 'Title', 'Section', 'Pageviews', 'Unique sessions', 'Entrances', 'Exits', 'Exit %', 'Avg time (s)', 'Avg scroll %', 'Avg load (s)'],
              data.topPages.map((x) => [x.path, x.title, x.group, x.pageviews, x.uniqueSessions, x.entrances, x.exits, x.exitRate, Math.round(x.avgTimeMs / 1000), x.avgScroll, x.avgLoadMs ? (x.avgLoadMs / 1000).toFixed(1) : '']))} />}>
            {!data.topPages.length ? <Empty /> : (
              <Table max="max-h-[560px]">
                <THead><Th>Page</Th><Th>Section</Th><Th right>Pageviews</Th><Th right>Sessions</Th><Th right>Entrances</Th><Th right>Exits</Th><Th right>Exit rate</Th><Th right>Avg. time</Th><Th right>Avg. scroll</Th><Th right>Load</Th></THead>
                <TBody>
                  {data.topPages.map((x) => (
                    <tr key={x.path} className="hover:bg-[#F9FAFB] cursor-pointer" onClick={() => openSessionsWith({ path: x.path })}>
                      <Td className="max-w-[320px]" title={x.title}><PageLink path={x.path} title={x.title} /></Td>
                      <Td className="text-[#98A2B3]">{x.group}</Td>
                      <Td right>{nf(x.pageviews)}</Td><Td right>{nf(x.uniqueSessions)}</Td><Td right>{nf(x.entrances)}</Td>
                      <Td right>{nf(x.exits)}</Td><Td right>{pctFmt(x.exitRate)}</Td><Td right>{x.avgTimeMs ? dur(x.avgTimeMs) : '—'}</Td>
                      <Td right>{x.avgScroll ? <ShareBar pct={x.avgScroll} /> : '—'}</Td>
                      <Td right>{secs(x.avgLoadMs)}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <Card title="Blog articles" icon={<BookOpen size={14} />} tone="#8B5CF6" sub="Views, read-through (scrolled 60%+ of the article) and the sign-ups / demos from sessions that read them"
            action={<CsvButton onClick={() => downloadCsv('blog-articles.csv', ['Article', 'Link', 'Views', 'Sessions', 'Visitors', 'Entrances', 'Avg time (s)', 'Avg scroll %', 'Reads', 'Read rate %', 'Assisted conversions'],
              data.topArticles.map((a) => [a.title || a.slug, `${SITE}${a.path}`, a.pageviews, a.uniqueSessions, a.visitors, a.entrances, Math.round(a.avgTimeMs / 1000), a.avgScroll, a.reads, a.readRate, a.assisted]))} />}>
            {!data.topArticles.length ? <Empty>No blog article views in this period.</Empty> : (
              <Table max="max-h-[520px]">
                <THead><Th>Article</Th><Th right>Views</Th><Th right>Sessions</Th><Th right>Visitors</Th><Th right>Entrances</Th><Th right>Avg. time</Th><Th right>Avg. scroll</Th><Th right>Reads</Th><Th right>Read rate</Th><Th right>Assisted conv.</Th></THead>
                <TBody>
                  {data.topArticles.map((a) => (
                    <tr key={a.path} className="hover:bg-[#F9FAFB] cursor-pointer" onClick={() => openSessionsWith({ path: a.path })}>
                      <Td className="max-w-[360px]" title={a.title}>
                        <a href={`${SITE}${a.path}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-[#101828] hover:text-[#059669] truncate block">{a.title || a.slug}</a>
                      </Td>
                      <Td right>{nf(a.pageviews)}</Td><Td right>{nf(a.uniqueSessions)}</Td><Td right>{nf(a.visitors)}</Td><Td right>{nf(a.entrances)}</Td>
                      <Td right>{a.avgTimeMs ? dur(a.avgTimeMs) : '—'}</Td>
                      <Td right>{a.avgScroll ? <ShareBar pct={a.avgScroll} color="#8B5CF6" /> : '—'}</Td>
                      <Td right>{a.reads ? <span className="font-semibold text-violet-700">{nf(a.reads)}</span> : '—'}</Td>
                      <Td right>{a.reads ? pctFmt(a.readRate) : '—'}</Td>
                      <Td right>{a.assisted ? <span className="font-semibold text-emerald-700">{nf(a.assisted)}</span> : '—'}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Landing pages" icon={<LogOut size={14} className="rotate-180" />} sub="Where sessions start · click to see those sessions" className="lg:col-span-2"
              action={<CsvButton onClick={() => breakdownCsv('landing-pages', 'Landing page', data.landingPages)} />}>
              <BreakdownTable rows={data.landingPages} label="Page" onRow={(l) => openSessionsWith({ landing: l })} />
            </Card>
            <Card title="Exit pages" icon={<LogOut size={14} />} tone="#EF4444" sub="Last page before leaving">
              <BarList color="rgba(239,68,68,0.08)" rows={data.exitPages.map((x) => ({ key: x.path, label: x.path, value: x.exits, sub: pctFmt(x.share) }))} />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Page flow" icon={<GitBranch size={14} />} sub="Most common moves from one page to the next">
              <FlowList rows={data.flows} />
            </Card>
            <Card title="Second page after landing" icon={<ArrowRight size={14} />} sub="Where people go straight after the page they arrived on">
              <FlowList rows={data.afterLanding} />
            </Card>
          </div>
        </div>
      ) : tab === 'conversions' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3">
            <Stat label="Sessions with a CTA click" value={nf(k.ctaSessions)} sub={`${nf(k.ctaClicks)} clicks · ${pctFmt(k.ctaRate)}`} icon={<MousePointerClick size={15} />} tone="pink" />
            <Stat label="Started get-started" value={nf(k.getStartedSessions)} sub={`${pctFmt((k.getStartedSessions / Math.max(1, k.sessions)) * 100)} of sessions`} icon={<Rocket size={15} />} tone="orange" />
            <Stat label="Sign-up hand-offs" value={nf(k.signUps)} sub={`${nf(k.dbSignUps)} sites registered (db)`} icon={<UserPlus size={15} />} tone="emerald" />
            <Stat label="Demos booked" value={nf(k.demos)} sub={`${nf(k.dbDemos)} in the database`} icon={<CalendarCheck size={15} />} tone="indigo" />
            <Stat label="Contact forms" value={nf(k.contacts)} sub={`${nf(k.newsletter)} blog subscribers`} icon={<Send size={15} />} tone="teal" />
            <Stat label="Conversion rate" value={pctFmt(k.conversionRate)} sub={`${nf(k.convertedSessions)} sessions`} icon={<Target size={15} />} tone="emerald" />
            <Stat label="Lead rate" value={pctFmt(k.leadRate)} sub="incl. contact & newsletter" icon={<Users size={15} />} tone="sky" />
            <Stat label="Plan clicks" value={nf(k.planClicks)} sub={`${nf(k.pricingSessions)} sessions saw pricing`} icon={<Tag size={15} />} tone="amber" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Conversion funnel" icon={<Target size={14} />} sub="Sessions reaching each step">
              <Funnel steps={data.funnel} />
            </Card>
            <Card title="Recent sign-ups, demos & enquiries" icon={<CalendarCheck size={14} />} tone="#6366F1" sub="Click for the full journey that led there">
              {!data.recentConversions.length ? <Empty>No conversions recorded in this period yet.</Empty> : (
                <div className="divide-y divide-[#F2F4F7] max-h-[360px] overflow-y-auto">
                  {data.recentConversions.map((c) => {
                    const ui = EVENT_UI[c.name] || {};
                    return (
                      <button key={`${c.sessionId}-${c.at}-${c.name}`} onClick={() => setOpenSession(c.sessionId)} className="w-full flex items-center gap-3 py-2 text-left hover:bg-[#F9FAFB]">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${ui.tone}`}>{ui.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] text-[#101828] truncate">
                            {c.booking ? <><b>{c.booking.name}</b>{c.booking.company ? ` · ${c.booking.company}` : ''}</> : ui.label}
                            {eventLabel(c) && !c.booking ? <span className="text-[#475467]"> · {eventLabel(c)}</span> : null}
                          </span>
                          <span className="block text-[10.5px] text-[#98A2B3] truncate">
                            {flag(c.country)} {c.channel || 'Direct'} · landed on {c.landing || '—'}{c.booking ? ` · call ${dateTime(c.booking.start)}` : ''}
                          </span>
                        </span>
                        <span className="text-[11px] text-[#98A2B3] w-24 text-right flex-shrink-0">{dateTime(c.at)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <Card title="CTA clicks by button" icon={<MousePointerClick size={14} />} tone="#EC4899" sub="Button text, how many sessions clicked it and how many of those went on to sign up or book a demo"
            action={<CsvButton onClick={() => downloadCsv('cta-clicks.csv', ['Button', 'Goes to', 'Clicks', 'Sessions', 'Converted sessions', 'Conversion %', 'Clicked most on'],
              data.ctaByLabel.map((c) => [c.label, c.target, c.clicks, c.sessions, c.conversions, c.conversionRate, c.topPage]))} />}>
            {!data.ctaByLabel.length ? <Empty>No CTA clicks recorded in this period.</Empty> : (
              <Table max="max-h-[420px]">
                <THead><Th>Button</Th><Th>Goes to</Th><Th right>Clicks</Th><Th right>Sessions</Th><Th right>Converted</Th><Th right>Conv. rate</Th><Th>Clicked most on</Th></THead>
                <TBody>
                  {data.ctaByLabel.map((c) => (
                    <tr key={c.label}>
                      <Td className="max-w-[260px] truncate font-medium text-[#101828]" title={c.label}>{c.label}</Td>
                      <Td className="max-w-[220px] truncate text-[#98A2B3]" title={c.target}>{c.target || '—'}</Td>
                      <Td right>{nf(c.clicks)}</Td><Td right>{nf(c.sessions)}</Td>
                      <Td right>{c.conversions ? <span className="font-semibold text-emerald-700">{nf(c.conversions)}</span> : '—'}</Td>
                      <Td right>{pctFmt(c.conversionRate)}</Td>
                      <Td className="max-w-[200px] truncate">{c.topPage}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Plan interest" icon={<Tag size={14} />} tone="#F59E0B" sub="Pricing plan buttons clicked">
              <BarList color="rgba(245,158,11,0.12)" rows={data.planInterest.map((x) => ({ key: x.plan, label: x.plan, value: x.clicks, sub: `${nf(x.sessions)} sess.${x.conversions ? ` · ${nf(x.conversions)} conv.` : ''}` }))} empty="No plan clicks in this period." />
            </Card>
            <Card title="Site types picked" icon={<Rocket size={14} />} tone="#F97316" sub="On get-started: picked → continued to sign-up">
              <BarList color="rgba(249,115,22,0.10)" rows={data.siteTypePicks.map((x) => ({ key: x.type, label: SITE_TYPE_LABEL[x.type] || x.type, value: x.picks || x.submits, sub: `${nf(x.submits)} continued` }))} empty="Nobody picked a site type in this period." />
            </Card>
            <Card title="Clicks on each page" icon={<LayoutGrid size={14} />} sub="Where CTA clicks happen">
              <BarList rows={data.ctaByPage.map((x) => ({ key: x.path, label: x.path, value: x.clicks, sub: `${nf(x.sessions)} sess.` }))} empty="No CTA clicks in this period." />
            </Card>
          </div>

          <Card title="Conversion by solution, product & pricing page" icon={<Building2 size={14} />} tone="#0EA5E9" sub="Sessions that viewed the page at any point · click for those sessions">
            <Table>
              <THead><Th>Page</Th><Th>Type</Th><Th right>Sessions</Th><Th right>CTA rate</Th><Th right>Sign-ups + demos</Th><Th right>Conv. rate</Th><Th right>Leads</Th></THead>
              <TBody>
                {data.intentPages.map((x) => (
                  <tr key={x.path} className="hover:bg-[#F9FAFB] cursor-pointer" onClick={() => openSessionsWith({ path: x.path })}>
                    <Td className="font-medium text-[#101828]">{x.label} <span className="text-[#98A2B3] font-normal">{x.path}</span></Td>
                    <Td className="text-[#98A2B3]">{x.kind}</Td>
                    <Td right>{nf(x.sessions)}</Td><Td right>{pctFmt(x.ctaRate)}</Td>
                    <Td right>{x.conversions ? <span className="font-semibold text-emerald-700">{nf(x.conversions)}</span> : '—'}</Td>
                    <Td right>{pctFmt(x.conversionRate)}</Td><Td right>{x.leads ? nf(x.leads) : '—'}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Conversion by channel" icon={<Megaphone size={14} />} tone="#EC4899" action={<CsvButton onClick={() => breakdownCsv('conversion-by-channel', 'Channel', data.channels)} />}>
              <BarList color="rgba(5,150,105,0.12)" rows={[...data.channels].sort((a, b) => b.conversions - a.conversions || b.sessions - a.sessions).map((c) => ({
                key: c.key, label: <ChannelBadge channel={c.key} />, value: c.conversionRate, sub: `${nf(c.conversions)} of ${nf(c.sessions)}`, onClick: () => openSessionsWith({ channel: c.key, outcome: 'converted' }),
              }))} format={pctFmt} max={Math.max(1, ...data.channels.map((c) => c.conversionRate))} />
            </Card>
            <Card title="Conversion by landing page" icon={<LogOut size={14} className="rotate-180" />}>
              <BarList color="rgba(5,150,105,0.12)" rows={[...data.landingPages].filter((l) => l.sessions >= 2).sort((a, b) => b.conversions - a.conversions || b.sessions - a.sessions).slice(0, 12).map((l) => ({
                key: l.key, label: l.key, value: l.conversionRate, sub: `${nf(l.conversions)} of ${nf(l.sessions)}`, onClick: () => openSessionsWith({ landing: l.key }),
              }))} format={pctFmt} max={Math.max(1, ...data.landingPages.map((c) => c.conversionRate))} empty="Not enough sessions yet." />
            </Card>
          </div>

          <Card title="App stores, WhatsApp, email & other sites" icon={<Store size={14} />} tone="#475467" sub="Links that take visitors off the site">
            {!data.outboundClicks.length ? <Empty>No outbound clicks in this period.</Empty> : (
              <Table>
                <THead><Th>Type</Th><Th>Link</Th><Th right>Clicks</Th><Th right>Sessions</Th></THead>
                <TBody>
                  {data.outboundClicks.map((o) => (
                    <tr key={`${o.name}-${o.label}`}>
                      <Td><span className={`inline-flex items-center gap-1.5 px-1.5 py-px rounded-full text-[10.5px] font-semibold ${EVENT_UI[o.name]?.tone || ''}`}>{EVENT_UI[o.name]?.icon}{EVENT_UI[o.name]?.label || o.name}</span></Td>
                      <Td className="max-w-[360px] truncate" title={o.target}>{o.label || o.target}</Td>
                      <Td right>{nf(o.clicks)}</Td><Td right>{nf(o.sessions)}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>
      ) : tab === 'acquisition' ? (
        <div className="space-y-4">
          <Card title="Channels" icon={<Megaphone size={14} />} tone="#EC4899" sub="How sessions arrived · click a row to see its sessions"
            action={<CsvButton onClick={() => breakdownCsv('channels', 'Channel', data.channels)} />}>
            <BreakdownTable rows={data.channels} label="Channel" render={(c) => <ChannelBadge channel={c} />} onRow={(c) => openSessionsWith({ channel: c })} />
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Referring sites" icon={<Link2 size={14} />} action={<CsvButton onClick={() => breakdownCsv('referrers', 'Site', data.referrers)} />}>
              <BarList rows={data.referrers.map((r) => ({ key: r.key, label: r.key, value: r.sessions, sub: `${pctFmt(r.bounceRate)} bounce${r.conversions ? ` · ${nf(r.conversions)} conv.` : ''}`, onClick: () => openSessionsWith({ q: r.key }) }))} empty="No external referrers — most visits are direct." />
            </Card>
            <Card title="Channel mix" icon={<BarChart3 size={14} />}>
              <SplitBar parts={data.channels.slice(0, 7).map((c) => ({ label: c.key, value: c.sessions }))} />
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {data.channels.slice(0, 6).map((c) => (
                  <div key={c.key} className="bg-[#F9FAFB] rounded-lg p-2.5">
                    <p className="text-[10.5px] text-[#98A2B3]">{c.key}</p>
                    <p className="text-[13px] font-semibold text-[#101828]">{dur(c.avgSessionMs)} <span className="text-[10.5px] font-normal text-[#98A2B3]">avg session</span></p>
                    <p className="text-[10.5px] text-[#475467]">{pctFmt(c.bounceRate)} bounce · {(c.pageviews / Math.max(1, c.sessions)).toFixed(1)} pages · {pctFmt(c.conversionRate)} conv.</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
          <Card title="Referring pages" icon={<Link2 size={14} />} sub="The exact page that linked to us">
            <BreakdownTable rows={data.referrerUrls} label="Page" />
          </Card>
          <Card title="Campaigns (UTM tags)" icon={<Megaphone size={14} />} tone="#F59E0B" sub="source / medium / campaign — tag links in social posts, emails and ads with utm_source, utm_medium, utm_campaign"
            action={<CsvButton onClick={() => breakdownCsv('campaigns', 'Source / medium / campaign', data.utmCampaigns)} />}>
            <BreakdownTable rows={data.utmCampaigns} label="Source / medium / campaign" />
          </Card>
        </div>
      ) : tab === 'audience' ? (
        <div className="space-y-4">
          <Card title="Countries" icon={<MapPin size={14} />} tone="#0EA5E9" sub="From the IP (VPN and datacenter IPs fall back to the device timezone) · click a row to see sessions"
            action={<CsvButton onClick={() => breakdownCsv('countries', 'Country', data.countries)} />}>
            <BreakdownTable rows={data.countries} label="Country" render={(c) => <>{flag(c)} {countryName(c)}</>} onRow={(c) => c !== 'Unknown' && openSessionsWith({ country: c })} />
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card title="Cities" icon={<Building2 size={14} />} tone="#0EA5E9">
              <BarList color="rgba(14,165,233,0.10)" rows={data.cities.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share), onClick: () => openSessionsWith({ q: d.key.split(',')[0] }) }))} empty="No cities resolved yet." />
            </Card>
            <Card title="Timezone" icon={<Clock size={14} />}>
              <BarList rows={data.timezones.map((d) => ({ key: d.key, label: d.key.replace(/_/g, ' '), value: d.sessions, sub: pctFmt(d.share) }))} />
            </Card>
            <Card title="Language" icon={<Languages size={14} />} tone="#8B5CF6">
              <BarList color="rgba(139,92,246,0.10)" rows={data.languages.map((d) => ({ key: d.key, label: `${languageName(d.key)}${d.key !== 'Unknown' ? ` (${d.key})` : ''}`, value: d.sessions, sub: pctFmt(d.share) }))} />
            </Card>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card title="How loyal" icon={<Repeat size={14} />} sub="Sessions per visitor in this period">
              <Columns height="h-24" data={data.loyalty.sessionsPerVisitor.map((d) => ({ label: d.label, value: d.count }))} />
              <p className="text-[10.5px] font-semibold text-[#98A2B3] uppercase tracking-wider mt-4 mb-2">Time since first visit</p>
              <Columns height="h-20" color="#8B5CF6" data={data.loyalty.visitorAge.map((d) => ({ label: d.label, value: d.count }))} />
            </Card>
            <Card title="Session length" icon={<Timer size={14} />} tone="#6366F1">
              <Columns height="h-28" color="#6366F1" data={data.sessionLength.map((d) => ({ label: d.label, value: d.count }))} />
            </Card>
            <Card title="Pages per session" icon={<BookOpen size={14} />} tone="#14B8A6">
              <Columns height="h-28" color="#14B8A6" data={data.pagesPerSession.map((d) => ({ label: d.label, value: d.count }))} />
            </Card>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card title="How far people scroll" icon={<Activity size={14} />} sub="Deepest scroll in the session (new beacon only)">
              <Columns height="h-28" data={data.scrollDepth.map((d) => ({ label: d.label, value: d.count }))} />
            </Card>
            <Card title="VPN & datacenter traffic" icon={<ShieldAlert size={14} />} tone="#F59E0B" sub="Their IP country is the server's, so the device timezone is used instead">
              <SplitBar parts={data.vpn.map((d) => ({ label: d.key, value: d.sessions }))} />
            </Card>
          </div>
          <Card title="Most engaged visitors" icon={<Users size={14} />} sub="By sessions in this period · click to see their sessions"
            action={<CsvButton onClick={() => downloadCsv('top-visitors.csv', ['Visitor', 'Country', 'City', 'Device', 'Channel', 'Sessions', 'Pageviews', 'Time on site (s)', 'CTA clicks', 'Converted sessions', 'Lead sessions', 'First seen', 'Last seen'],
              data.topVisitors.map((v) => [v.visitorId, v.country, v.city, v.device?.type, v.channel, v.sessions, v.pageviews, Math.round(v.durationMs / 1000), v.ctas, v.conversions, v.leads, v.firstSeen, v.lastSeen]))} />}>
            {!data.topVisitors.length ? <Empty /> : (
              <Table>
                <THead><Th>Visitor</Th><Th>Location</Th><Th>Device</Th><Th>Source</Th><Th right>Sessions</Th><Th right>Pageviews</Th><Th right>Time on site</Th><Th right>CTA</Th><Th right>Converted</Th><Th>First seen</Th><Th>Last seen</Th></THead>
                <TBody>
                  {data.topVisitors.map((v) => (
                    <tr key={v.visitorId} onClick={() => openSessionsWith({ visitorId: v.visitorId })} className="cursor-pointer hover:bg-[#F9FAFB]">
                      <Td><span className="text-[#475467]">Visitor</span> <span className="font-mono text-[10.5px] text-[#98A2B3]">{shortId(v.visitorId)}</span></Td>
                      <Td>{flag(v.country)} {v.city || countryName(v.country)}</Td>
                      <Td><span className="inline-flex items-center gap-1 text-[#475467]"><DeviceIcon type={v.device?.type} />{v.device?.browser}</span></Td>
                      <Td><ChannelBadge channel={v.channel} /></Td>
                      <Td right>{nf(v.sessions)}</Td><Td right>{nf(v.pageviews)}</Td><Td right>{dur(v.durationMs)}</Td>
                      <Td right>{v.ctas ? nf(v.ctas) : '—'}</Td>
                      <Td right>{v.conversions ? <span className="font-semibold text-emerald-700">{nf(v.conversions)}</span> : '—'}</Td>
                      <Td>{dateTime(v.firstSeen)}</Td><Td>{ago(v.lastSeen)}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Median page load" value={secs(data.speed.medianMs)} sub={`${nf(data.speed.samples)} loads measured`} icon={<Gauge size={15} />} tone="emerald" />
            <Stat label="p75 load" value={secs(data.speed.p75Ms)} sub="slowest 25% load in" icon={<Timer size={15} />} tone="amber" />
            <Stat label="p95 load" value={secs(data.speed.p95Ms)} sub="slowest 5% load in" icon={<AlertTriangle size={15} />} tone="red" />
            <Stat label="Server first byte" value={secs(data.speed.ttfbMs)} sub={`median · p75 ${secs(data.speed.ttfbP75Ms)}`} icon={<Cpu size={15} />} tone="sky" />
            <Stat label="Mobile sessions" value={pctFmt(data.devices.find((d) => d.key === 'mobile')?.share)} icon={<Smartphone size={15} />} tone="teal" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card title="Load time spread" icon={<Gauge size={14} />} sub="Full page load, first page of each visit">
              <Columns height="h-28" data={data.speed.distribution.map((d) => ({ label: d.label, value: d.count }))} />
            </Card>
            <Card title="Speed by part of the site" icon={<LayoutGrid size={14} />} className="lg:col-span-2">
              <SpeedTable rows={data.speed.byGroup} label="Section" />
            </Card>
          </div>
          <Card title="Speed by page" icon={<Eye size={14} />} sub="Pages people landed on (first page of a load carries the timing)">
            <SpeedTable rows={data.speed.byPage} label="Page" />
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Speed by device" icon={<Monitor size={14} />}>
              <SpeedTable rows={data.speed.byDevice} label="Device" render={(x) => <span className="inline-flex items-center gap-1.5 capitalize"><DeviceIcon type={x} size={12} />{x}</span>} />
            </Card>
            <Card title="Speed by connection" icon={<Wifi size={14} />}>
              <SpeedTable rows={data.speed.byNetwork} label="Connection" render={(x) => x.toUpperCase()} />
            </Card>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card title="Device type" icon={<Monitor size={14} />}>
              <BarList rows={data.devices.map((d) => ({ key: d.key, label: <span className="inline-flex items-center gap-1.5 capitalize"><DeviceIcon type={d.key} size={12} />{d.key}</span>, value: d.sessions, sub: pctFmt(d.share), onClick: () => openSessionsWith({ device: d.key }) }))} />
            </Card>
            <Card title="Operating system" icon={<Monitor size={14} />} tone="#0EA5E9">
              <BarList color="rgba(14,165,233,0.10)" rows={data.os.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share), onClick: d.key !== 'Unknown' ? () => openSessionsWith({ os: d.key }) : undefined }))} />
            </Card>
            <Card title="Browser" icon={<Globe size={14} />} tone="#8B5CF6">
              <BarList color="rgba(139,92,246,0.10)" rows={data.browsers.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share), onClick: d.key !== 'Unknown' ? () => openSessionsWith({ browser: d.key }) : undefined }))} />
            </Card>
            <Card title="System versions" icon={<Cpu size={14} />} tone="#0EA5E9">
              <BarList color="rgba(14,165,233,0.10)" rows={data.osVersions.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share) }))} />
            </Card>
            <Card title="Browser versions" icon={<Globe size={14} />} tone="#8B5CF6">
              <BarList color="rgba(139,92,246,0.10)" rows={data.browserVersions.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share) }))} />
            </Card>
            <Card title="Phone & tablet models" icon={<Smartphone size={14} />} tone="#14B8A6" sub="Where the browser reports one">
              <BarList color="rgba(20,184,166,0.10)" rows={data.models.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share) }))} empty="No models reported yet." />
            </Card>
            <Card title="Screen size" icon={<Monitor size={14} />} tone="#F59E0B">
              <BarList color="rgba(245,158,11,0.10)" rows={data.screens.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share) }))} />
            </Card>
            <Card title="Browser window size" icon={<LayoutGrid size={14} />} tone="#F59E0B" sub="What's actually visible">
              <BarList color="rgba(245,158,11,0.10)" rows={data.viewports.map((d) => ({ key: d.key, label: d.key, value: d.sessions, sub: pctFmt(d.share) }))} empty="Recorded by the new beacon only." />
            </Card>
            <Card title="Connection" icon={<Wifi size={14} />} tone="#EC4899">
              <BarList color="rgba(236,72,153,0.10)" rows={data.networks.map((d) => ({ key: d.key, label: d.key.toUpperCase(), value: d.sessions, sub: pctFmt(d.share) }))} empty="Not reported by these browsers." />
            </Card>
          </div>
        </div>
      )}

      {data && tab !== 'live' && tab !== 'sessions' && (
        <p className="text-[11.5px] text-[#98A2B3] flex items-start gap-1.5">
          <Info size={12} className="mt-0.5 flex-shrink-0" />
          <span>
            Showing {rangeLabel} · updated {ago(data.generatedAt)} · Lagos time. Sites registered and demo calls come from the database.
            Time on page, scroll, CTA and conversion events, speed and new/returning are recorded by the new beacon; earlier pageviews come from the original one.
            To keep your own visits out, open <a href={`${SITE}/?ac_internal=1`} target="_blank" rel="noreferrer" className="text-[#059669] hover:underline">area-connector.com/?ac_internal=1</a> once in each browser you use.
          </span>
        </p>
      )}

      {openSession && (
        <SessionDrawer
          sessionId={openSession}
          onClose={() => setOpenSession(null)}
          onOpenSession={setOpenSession}
          onVisitorSessions={(vid) => { setOpenSession(null); setRange('90d'); openSessionsWith({ visitorId: vid }); }}
        />
      )}
    </div>
  );
}
