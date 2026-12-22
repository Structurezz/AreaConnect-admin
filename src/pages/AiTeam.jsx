import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Play, Pause, RefreshCw, Send, Check, X, Sunrise, Users, Zap, Activity, Inbox, ListChecks, FileText,
  TrendingUp, TrendingDown, Eye, UserPlus, CalendarCheck, Mail, Share2, ChevronDown, Bot, Phone, ShieldCheck, MessageCircle, ExternalLink, Brain, Plus, Target, Timer, Megaphone, HeartHandshake,
} from 'lucide-react';
import { EmailsTab, EmailPreview, TaskDetail, Department, usePaged, Pager, SectionTitle } from '../components/aiTeam/Details';
import Office from '../components/aiTeam/Office';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { aiTeamAPI } from '../api';
import Spinner from '../components/ui/Spinner';

// Admin → AI team: seven AI agents (server services/team) working around the
// clock on visibility: social, sales, content, growth, customer success and
// quality (Funmi checks every email before it goes out).
// Live status and feed, emails waiting for your OK, the morning report and
// the daily standup, and controls to run, pause, instruct or put on autopilot.

const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const ago = (d) => {
  const s = Math.max(0, (Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
const lagos = (d, opts = { hour: '2-digit', minute: '2-digit' }) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', ...opts }) : '');
const nextLabel = (d) => {
  const today = lagos(new Date(), { day: 'numeric' }) === lagos(d, { day: 'numeric' });
  return today ? lagos(d) : `${lagos(d, { weekday: 'short' })} ${lagos(d)}`;
};

const KIND_STYLE = {
  start:   { label: 'Started',  tone: '#475467', bg: '#F2F4F7' },
  done:    { label: 'Done',     tone: '#067647', bg: '#ECFDF3' },
  insight: { label: 'Insight',  tone: '#175CD3', bg: '#EFF8FF' },
  alert:   { label: 'Heads up', tone: '#B54708', bg: '#FFFAEB' },
  error:   { label: 'Problem',  tone: '#B42318', bg: '#FEF3F2' },
  handoff: { label: 'Handoff',  tone: '#6941C6', bg: '#F4F3FF' },
  note:    { label: 'Note',     tone: '#475467', bg: '#F9FAFB' },
};
const TASK_STATUS = {
  queued: ['Queued', '#475467', '#F2F4F7'], running: ['Working', '#175CD3', '#EFF8FF'], done: ['Done', '#067647', '#ECFDF3'],
  failed: ['Failed', '#B42318', '#FEF3F2'], needs_approval: ['Needs your OK', '#B54708', '#FFFAEB'], approved: ['Approved', '#067647', '#ECFDF3'],
  rejected: ['Turned down', '#475467', '#F2F4F7'], skipped: ['Skipped', '#475467', '#F2F4F7'],
};
const YOU = { key: 'you', name: 'You', color: '#101828', role: 'Founder' };

function Avatar({ agent, size = 36, pulse = false }) {
  return (
    <span className="relative inline-flex flex-shrink-0">
      <span className="rounded-full flex items-center justify-center text-white font-bold" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${agent.color}, ${agent.color}bb)` }}>
        {agent.name[0]}
      </span>
      {pulse && <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white animate-pulse" style={{ background: '#12B76A' }} />}
    </span>
  );
}

function Pill({ tone, bg, children }) {
  return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={{ color: tone, background: bg }}>{children}</span>;
}

// ── Numbers strip ───────────────────────────────────────────────────
function AiCost({ u }) {
  const n = (x) => `₦${Math.round(x || 0).toLocaleString('en-NG')}`;
  const AREA = { team: 'Agents\' work', calls: 'Meetings', social: 'Social posts', articles: 'Articles', search: 'Web search' };
  const max = Math.max(1, ...u.days.map((d) => d.ngn));
  const cards = [['Today', n(u.today.ngn), `${u.today.calls || 0} AI calls`], ['This month', n(u.month.ngn), `$${u.month.usd.toFixed(2)}`], ['Month at this rate', n(u.projectedMonth.ngn), 'from the last 7 days']];
  return (
    <div className="glass-card p-4">
      <div className="grid grid-cols-3 gap-3">
        {cards.map(([label, value, sub]) => (
          <div key={label}><div className="text-[11.5px] text-[#667085]">{label}</div><div className="text-[20px] font-semibold text-[#101828] leading-tight">{value}</div><div className="text-[11px] text-[#98A2B3]">{sub}</div></div>
        ))}
      </div>
      {u.days.length > 1 && (
        <div className="mt-4 flex items-end gap-1 h-16">
          {u.days.map((d) => <div key={d.day} title={`${d.day}: ${n(d.ngn)}`} className="flex-1 rounded-t" style={{ height: `${Math.max(4, (d.ngn / max) * 100)}%`, background: '#A78BFA' }} />)}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#667085]">
        {Object.entries(u.byArea).sort((a, b) => b[1] - a[1]).map(([k, v]) => <span key={k}>{AREA[k] || k}: <b className="text-[#344054]">{n(v)}</b></span>)}
        {Object.entries(u.byModel).map(([k, v]) => <span key={k} className="text-[#98A2B3]">{k}: {n(v)}</span>)}
      </div>
    </div>
  );
}

// Emeka's ladder: every agent's rank (Novice → Ultimate), moved each evening
// on the sign-ups credited to them.
function Ranks({ r, agents, onOpen }) {
  const top = r.ladder.length - 1;
  const rows = Object.entries(r.agents).sort(([, a], [, b]) => b.rank - a.rank);
  return (
    <div className="glass-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-[13px] text-[#475467]">
          <span className="font-semibold text-[#101828]">{r.today?.total ?? 0} sign-up{r.today?.total === 1 ? '' : 's'} today</span>
          {r.last && <> · last review {new Date(r.last.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}: {r.last.total} sign-up{r.last.total === 1 ? '' : 's'}</>}
        </p>
        <button className="text-[12px] font-semibold text-[#B42318] hover:underline" onClick={() => onOpen('emeka')}>Emeka's work &rsaquo;</button>
      </div>
      {r.last?.say && <p className="text-[12.5px] text-[#101828] rounded-lg px-3 py-2 mb-3" style={{ background: '#FEF3F2' }}>{r.last.say}</p>}
      <div className="flex flex-col gap-2">
        {rows.map(([k, a]) => {
          const ag = agents.find((x) => x.key === k);
          const h = a.history[a.history.length - 1];
          const move = !h ? null : h.to > h.from ? ['▲', '#067647'] : h.to < h.from ? ['▼', '#B42318'] : ['–', '#667085'];
          return (
            <div key={k} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: '#F9FAFB', border: '1px solid #F2F4F7' }}>
              {ag && <Avatar agent={ag} size={28} />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#101828]">{ag?.name || k}</span>
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={a.rank === top ? { background: '#101828', color: '#FEC84B' } : { background: '#fff', color: ag?.color || '#344054', border: `1px solid ${ag?.color || '#D0D5DD'}` }}>{a.name}</span>
                  {move && <span className="text-[11px] font-bold" style={{ color: move[1] }}>{move[0]}</span>}
                  <span className="text-[11.5px] text-[#667085]">{r.today?.per?.[k] ?? 0} today · {a.credit}</span>
                </div>
                {a.note && <p className="text-[12px] text-[#475467] mt-0.5 line-clamp-2">{a.note}</p>}
              </div>
              <div className="hidden sm:flex gap-0.5" title={`Rank ${a.rank + 1} of ${r.ladder.length}`}>
                {r.ladder.map((n, i) => <span key={n} className="w-2 h-4 rounded-sm" style={{ background: i <= a.rank ? (ag?.color || '#344054') : '#EAECF0' }} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Playbook({ p }) {
  const cols = [
    ['Works', p.wins, '#067647', '#ECFDF3'],
    ["Doesn't work", p.losses, '#B42318', '#FEF3F2'],
    ['Testing next', p.tests, '#175CD3', '#EFF8FF'],
    ['Biggest naira moves', p.money, '#6941C6', '#F9F5FF'],
  ].filter(([, xs]) => xs?.length);
  return (
    <div className="glass-card p-4">
      <p className="text-[14px] font-semibold text-[#101828] mb-3">{p.headline}</p>
      <div className="grid gap-3 md:grid-cols-2">
        {cols.map(([title, xs, fg, bg]) => (
          <div key={title} className="rounded-xl p-3" style={{ background: bg }}>
            <p className="text-[11.5px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: fg }}>{title}</p>
            <ul className="space-y-1.5">{xs.map((x, i) => <li key={i} className="text-[12.5px] leading-snug text-[#344054]">• {x}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metrics({ m }) {
  if (!m) return null;
  const ch = m.site.visitorsChange;
  const items = [
    { icon: Eye, label: 'Visitors this week', value: m.site.visitors7, sub: <span className="inline-flex items-center gap-0.5" style={{ color: ch >= 0 ? '#067647' : '#B42318' }}>{ch >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{ch >= 0 ? '+' : ''}{ch}%</span> },
    { icon: Activity, label: 'Page views (24 h)', value: m.site.views24 },
    { icon: UserPlus, label: 'Sign-ups (7 d)', value: m.signups.estates7, sub: `${m.signups.active} paying` },
    { icon: CalendarCheck, label: 'Demos ahead', value: m.demos.upcoming },
    { icon: Mail, label: 'Prospects emailed (24 h)', value: m.sales.contacted24, sub: `${m.sales.total} in pipeline` },
    { icon: Share2, label: 'Posts (24 h)', value: m.social.posted24, sub: `${m.social.reels7} Reels this week` },
  ];
  const g = m.goal;
  const r = m.revenue;
  const naira = (n) => `₦${Math.round(n || 0).toLocaleString('en-NG')}`;
  const short = (n) => (n >= 1e9 ? `₦${(n / 1e9).toFixed(n % 1e9 ? 1 : 0)}bn` : n >= 1e6 ? `₦${(n / 1e6).toFixed(1)}m` : naira(n));
  return (
    <>
    {r && (
      <div className="glass-card px-4 py-3 mb-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#7C3AED]">The money target</p>
            <p className="text-[14px] font-semibold text-[#101828]">{short(r.target2027)} revenue in 2027 · {short(r.needMonthly)} a month</p>
          </div>
          <div className="flex-1 min-w-[160px]">
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: '#F4EBFF' }}>
              <div className="h-full rounded-full" style={{ width: `${Math.max(r.mrr ? 1 : 0, Math.min(100, (r.mrr / r.needMonthly) * 100))}%`, background: 'linear-gradient(90deg,#A78BFA,#7C3AED)' }} />
            </div>
          </div>
          <p className="text-[13px] text-[#475467] whitespace-nowrap"><b className="text-[20px] text-[#101828]">{naira(r.mrr)}</b> /month now</p>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#667085]">
          <span><b className="text-[#344054]">{r.paying}</b> paying site{r.paying === 1 ? '' : 's'}</span>
          <span>Gap <b className="text-[#344054]">{short(r.gapMonthly)}</b>/month ≈ <b className="text-[#344054]">{r.estatesNeeded.toLocaleString()}</b> estates</span>
          <span><b className="text-[#344054]">{r.comped}</b> on free comps, worth <b className="text-[#344054]">{naira(r.compedWorth)}</b>/month if converted</span>
          {r.compsEnding?.length > 0 && <span className="text-[#B54708]">Ending soon: {r.compsEnding.map((x) => `${x.name} (${new Date(x.endsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`).join(', ')}</span>}
          <span>Dues through the app (30 d): <b className="text-[#344054]">{naira(r.dues30?.amount)}</b></span>
        </div>
      </div>
    )}
    {g && (
      <div className="glass-card px-4 py-3 mb-3 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#059669]">The goal</p>
          <p className="text-[14px] font-semibold text-[#101828]">25 paying Lagos estates by 13 March 2027</p>
        </div>
        <div className="flex-1 min-w-[160px]">
          <div className="h-2.5 rounded-full overflow-hidden" style={{ background: '#ECFDF3' }}>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (g.payingLagos / g.target) * 100)}%`, background: 'linear-gradient(90deg,#10B981,#059669)' }} />
          </div>
        </div>
        <p className="text-[13px] text-[#475467] whitespace-nowrap"><b className="text-[20px] text-[#101828]">{g.payingLagos}</b> / {g.target}{g.compedLagos ? ` (+${g.compedLagos} on comps)` : ''} · {g.daysLeft} days left</p>
      </div>
    )}
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
      {items.map(({ icon: Icon, label, value, sub }) => (
        <div key={label} className="glass-card px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-[11.5px] text-[#667085]"><Icon size={13} />{label}</div>
          <div className="mt-1 flex items-baseline gap-2"><span className="text-[22px] leading-none font-semibold text-[#101828]">{value}</span>{sub && <span className="text-[11.5px] text-[#667085]">{sub}</span>}</div>
        </div>
      ))}
    </div>
    </>
  );
}

// ── Agent card ──────────────────────────────────────────────────────
function AgentCard({ a, onRun, onPause, onAutopilot, busy }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const state = a.state === 'working' ? <Pill tone="#175CD3" bg="#EFF8FF"><span className="w-1.5 h-1.5 rounded-full bg-[#2E90FA] animate-pulse" />Working</Pill>
    : a.state === 'paused' ? <Pill tone="#B54708" bg="#FFFAEB"><Pause size={10} />Paused</Pill>
      : <Pill tone="#067647" bg="#ECFDF3"><span className="w-1.5 h-1.5 rounded-full bg-[#12B76A]" />On duty</Pill>;
  return (
    <div className="glass-card p-4 flex flex-col gap-3" style={{ borderTop: `3px solid ${a.color}` }}>
      <div className="flex items-start gap-3">
        <Avatar agent={a} size={42} pulse={a.state === 'working'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2"><p className="text-[14px] font-semibold text-[#101828]">{a.name}</p>{state}</div>
          <p className="text-[12px] font-medium" style={{ color: a.color }}>{a.role}</p>
        </div>
      </div>
      <p className="text-[12px] text-[#475467] leading-snug">{a.mission}</p>

      <div className="rounded-lg px-3 py-2 text-[12px] min-h-[52px]" style={{ background: '#F9FAFB', border: '1px solid #F2F4F7' }}>
        {a.current ? (
          <><p className="text-[11px] font-semibold text-[#175CD3] flex items-center gap-1"><Spinner size={11} /> Now · {ago(a.current.since)}</p><p className="text-[#101828] mt-0.5 line-clamp-2">{a.current.title}</p></>
        ) : a.last ? (
          <><p className="text-[11px] font-semibold text-[#667085]">Last · {ago(a.last.at)}</p><p className="text-[#344054] mt-0.5 line-clamp-2">{a.last.text}</p></>
        ) : <p className="text-[#98A2B3]">Nothing yet. First job: {a.next[0] ? nextLabel(a.next[0].next) : 'soon'}</p>}
      </div>

      <div className="flex items-center gap-3 text-[11.5px] text-[#667085]">
        <span><b className="text-[#101828]">{a.today.done}</b> done today</span>
        {!!a.today.queued && <span><b className="text-[#101828]">{a.today.queued}</b> queued</span>}
        {!!a.today.failed && <span className="text-[#B42318]"><b>{a.today.failed}</b> failed</span>}
      </div>

      <div className="space-y-1">
        {a.next.map((n) => (
          <div key={n.job} className="flex items-center justify-between gap-2 text-[11.5px]">
            <span className="text-[#475467] truncate">{n.title}</span>
            <span className="text-[#98A2B3] tabular-nums whitespace-nowrap">{n.every ? `every ${n.every >= 60 ? `${n.every / 60} h` : `${n.every} min`}` : nextLabel(n.next)}</span>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-1 flex flex-wrap items-center gap-2">
        <div className="relative" ref={ref}>
          <button className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 disabled:opacity-50" disabled={busy} onClick={() => setOpen((o) => !o)}>
            {busy ? <Spinner size={12} /> : <Play size={12} />} Run a job <ChevronDown size={12} />
          </button>
          {open && (
            <div className="absolute z-20 left-0 mt-1 w-64 rounded-xl bg-white p-1 shadow-lg" style={{ border: '1px solid #EAECF0' }}>
              {a.jobs.map((j) => (
                <button key={j.key} className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#F9FAFB] text-[12.5px] text-[#344054]" onClick={() => { setOpen(false); onRun(a, j); }}>
                  {j.title}
                  <span className="block text-[11px] text-[#98A2B3]">{j.at ? `Daily at ${j.at.join(', ')}` : j.every ? `Every ${j.every >= 60 ? `${j.every / 60} h` : `${j.every} min`}` : 'When asked'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="btn-ghost text-[12px] px-2 py-1.5 rounded-lg inline-flex items-center gap-1" onClick={() => onPause(a)} title={a.state === 'paused' ? 'Resume' : 'Pause'}>
          {a.state === 'paused' ? <><Play size={12} /> Resume</> : <><Pause size={12} /> Pause</>}
        </button>
        {a.autopilotable && (
          <label className="ml-auto inline-flex items-center gap-1.5 text-[11.5px] text-[#475467] cursor-pointer" title="On autopilot, emails go out without waiting for your OK">
            <input type="checkbox" checked={a.autopilot} onChange={() => onAutopilot(a)} className="accent-[#059669]" /> Autopilot
          </label>
        )}
      </div>
    </div>
  );
}

// ── Feed ────────────────────────────────────────────────────────────
const dayLabel = (d) => {
  const key = (x) => new Date(x).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos' });
  if (key(d) === key(new Date())) return 'Today';
  if (key(d) === key(Date.now() - 864e5)) return 'Yesterday';
  return new Date(d).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' });
};

function Feed({ items, agents, filter, setFilter, onTask }) {
  const paged = usePaged(items, 15);
  const who = (k) => (k === 'you' ? YOU : agents.find((a) => a.key === k) || { name: k, color: '#98A2B3' });
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {[{ key: '', name: 'Everyone' }, ...agents, YOU].map((a) => (
          <button key={a.key} onClick={() => setFilter(a.key)} className="rounded-full px-3 py-1 text-[12px] font-medium"
            style={filter === a.key ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>{a.name}</button>
        ))}
      </div>
      <div className="glass-card divide-y divide-[#F2F4F7]">
        {items.length ? paged.rows.map((it, i) => {
          const a = who(it.agent);
          const k = KIND_STYLE[it.kind] || KIND_STYLE.note;
          const day = dayLabel(it.at);
          const newDay = i === 0 || dayLabel(paged.rows[i - 1].at) !== day;
          return (
            <div key={it._id}>
            {newDay && <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#98A2B3]" style={{ background: '#F9FAFB' }}>{day}</div>}
            <div className={`flex gap-3 px-4 py-3 ${it.task ? 'cursor-pointer hover:bg-[#F9FAFB]' : ''}`} onClick={() => it.task && onTask(it.task)}>
              <Avatar agent={a} size={30} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#101828]">{a.name}</span>
                  <Pill tone={k.tone} bg={k.bg}>{k.label}</Pill>
                  {it.agent === 'you' && it.data?.to && <span className="text-[11.5px] text-[#667085]">to {it.data.to === 'team' ? 'the team' : who(it.data.to).name}</span>}
                  <span className="text-[11.5px] text-[#98A2B3] ml-auto" title={new Date(it.at).toLocaleString()}>{ago(it.at)}</span>
                </div>
                <p className="text-[13px] text-[#344054] mt-0.5 break-words">{it.text}</p>
              </div>
            </div>
            </div>
          );
        }) : <p className="px-4 py-10 text-center text-[13px] text-[#667085]">No activity yet. The team starts its first jobs within a minute of the server starting.</p>}
      </div>
      <Pager paged={paged} label="updates" />
    </div>
  );
}

// ── Approvals ───────────────────────────────────────────────────────
// Ada asking to change the posting rules: what they are now, what she wants.
// Nothing changes until you approve (server posting guard, Lagos time).
function RulesRequest({ task, agent, onDone }) {
  const [busy, setBusy] = useState('');
  const r = task.input.rules;
  const quiet = (x) => (x?.quiet ? `${x.quiet.from}–${x.quiet.to}` : '–');
  const rows = [
    ['Posts a day', String(r.before?.maxPerDay ?? '–'), String(r.after?.maxPerDay ?? '–')],
    ['Hours between posts', String(r.before?.minGapHours ?? '–'), String(r.after?.minGapHours ?? '–')],
    ['Quiet hours (Lagos)', quiet(r.before), quiet(r.after)],
  ];
  const decide = async (yes) => {
    setBusy(yes ? 'yes' : 'no');
    try {
      await (yes ? aiTeamAPI.approve(task._id) : aiTeamAPI.reject(task._id));
      toast.success(yes ? 'Posting rules changed' : 'Turned down');
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  return (
    <div className="glass-card p-4">
      <div className="flex items-start gap-3">
        <Avatar agent={agent} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[#101828]">{task.summary || task.title || 'Change the posting rules'}</p>
          <p className="text-[12px] text-[#667085]">{agent.name} · {agent.role} · {ago(task.updatedAt)}</p>
        </div>
        <Pill tone="#be185d" bg="#FDF2F8"><Share2 size={10} />Posting rules</Pill>
      </div>
      <div className="mt-3 rounded-xl p-3" style={{ background: '#FDF2F8', border: '1px solid #FBCFE8' }}>
        {r.reason && <p className="text-[12.5px] text-[#344054] mb-2">{r.reason}</p>}
        <table className="text-[12.5px]">
          <thead><tr className="text-[11px] text-[#98A2B3]"><th /><th className="text-left font-medium pr-6">Now</th><th className="text-left font-medium">Asked for</th></tr></thead>
          <tbody>
            {rows.map(([l, a, b]) => (
              <tr key={l}><td className="text-[#667085] pr-6 py-0.5">{l}</td><td className="pr-6 text-[#344054] tabular-nums">{a}</td><td className={`tabular-nums ${a === b ? 'text-[#344054]' : 'font-bold text-[#be185d]'}`}>{a === b ? b : `→ ${b}`}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-[#667085]">Nothing changes until you approve. Instagram can restrict accounts that post too much, too close together or at night.</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button className="btn-ghost px-3 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!busy} onClick={() => decide(false)}>
          {busy === 'no' ? <Spinner size={12} /> : <X size={13} />} Turn down
        </button>
        <button className="btn-primary px-3 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!busy} onClick={() => decide(true)}>
          {busy === 'yes' ? <Spinner size={12} /> : <Check size={13} />} Approve
        </button>
      </div>
    </div>
  );
}

function Approval({ task, agent, onDone, agents }) {
  const [busy, setBusy] = useState('');
  const [prospects, setProspects] = useState(() => (task.input.prospects || []).map((p) => p.id));
  const [emails, setEmails] = useState(() => task.input.emails || []);
  const [openEmail, setOpenEmail] = useState(null);
  const [preview, setPreview] = useState(null);
  const kind = task.job === 'outreach' ? 'Pitch' : task.job === 'follow-up' ? 'Follow-up' : 'Customer check-in';
  const rowsFor = () => (task.input.prospects || emails).map((e) => ({
    task: task._id, key: task.job === 'health' ? e.estate : e.id, agent: task.agent, kind, status: 'waiting',
    to: e.email, name: e.name || e.site, company: e.company || e.site, subject: e.subject || `A calmer evening at ${e.company}`, createdAt: task.createdAt,
  }));
  const decide = async (yes) => {
    setBusy(yes ? 'yes' : 'no');
    try {
      if (yes && task.input.prospects && prospects.length !== task.input.prospects.length) await aiTeamAPI.editTask(task._id, { prospects });
      if (yes && task.input.emails) await aiTeamAPI.editTask(task._id, { emails });
      const { data } = await (yes ? aiTeamAPI.approve(task._id) : aiTeamAPI.reject(task._id));
      toast.success(yes ? (data.task.summary || 'Done') : 'Turned down');
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const count = task.input.prospects ? prospects.length : emails.length;
  const qa = task.input.qa || {};
  const heldWhy = (k) => qa.held?.[k];
  return (
    <div className="glass-card p-4">
      <div className="flex items-start gap-3">
        <Avatar agent={agent} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[#101828]">{task.summary}</p>
          <p className="text-[12px] text-[#667085]">{agent.name} · {agent.role} · {ago(task.updatedAt)}</p>
        </div>
      </div>
      {qa.notes && (
        <div className="mt-3 rounded-lg px-3 py-2 flex items-start gap-2 text-[12px]" style={{ background: '#FFF1F3', border: '1px solid #FECDD6' }}>
          <ShieldCheck size={14} className="text-[#e11d48] mt-0.5 flex-shrink-0" />
          <span className="text-[#344054]"><b className="text-[#e11d48]">Funmi checked this batch:</b> {qa.notes}</span>
        </div>
      )}

      {task.input.prospects && (
        <div className="mt-3 max-h-72 overflow-auto rounded-lg" style={{ border: '1px solid #F2F4F7' }}>
          {task.input.prospects.map((p) => (
            <label key={p.id} className="flex items-center gap-3 px-3 py-2 text-[12.5px] border-b border-[#F2F4F7] last:border-0 cursor-pointer hover:bg-[#F9FAFB]">
              <input type="checkbox" className="accent-[#059669]" checked={prospects.includes(p.id)} onChange={() => setProspects((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} />
              <span className="min-w-0 flex-1"><span className="font-medium text-[#101828]">{p.name}</span> <span className="text-[#667085]">· {p.company}{p.city ? `, ${p.city}` : ''}</span>{heldWhy(p.id) && <span className="block text-[11.5px] text-[#e11d48]">Funmi: {heldWhy(p.id)}</span>}</span>
              <span className="text-[#98A2B3] truncate max-w-[35%]">{p.email}</span>
              <button type="button" className="text-[11.5px] font-medium text-[#059669] whitespace-nowrap" onClick={(ev) => { ev.preventDefault(); setPreview(rowsFor().find((r) => r.key === p.id)); }}>Preview</button>
            </label>
          ))}
        </div>
      )}
      {task.input.prospects && <p className="mt-2 text-[11.5px] text-[#667085]">Each gets the AreaConnector pitch email (the same one as Pitch deck &amp; leads), signed by you. Untick anyone you don't want emailed.</p>}

      {task.input.emails && (
        <div className="mt-3 space-y-2">
          {emails.map((e, i) => (
            <div key={e.id || e.estate} className="rounded-lg" style={{ border: '1px solid #EAECF0' }}>
              <button className="w-full text-left px-3 py-2 flex items-center gap-2 text-[12.5px]" onClick={() => setOpenEmail(openEmail === i ? null : i)}>
                <span className="font-medium text-[#101828] truncate">{e.name || e.site}</span>
                {heldWhy(e.id || e.estate) && <span className="rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold text-[#e11d48] bg-[#FFF1F3] whitespace-nowrap" title={heldWhy(e.id || e.estate)}>Funmi: {heldWhy(e.id || e.estate)}</span>}
                <span className="text-[#98A2B3] truncate">{e.email}</span>
                <span className="ml-auto text-[#667085] truncate max-w-[45%]">{e.subject}</span>
                <ChevronDown size={13} className={`flex-shrink-0 transition-transform ${openEmail === i ? 'rotate-180' : ''}`} />
              </button>
              {openEmail === i && (
                <div className="px-3 pb-3 space-y-2">
                  <input className="input-field text-[12.5px]" value={e.subject} onChange={(ev) => setEmails((l) => l.map((x, k) => (k === i ? { ...x, subject: ev.target.value } : x)))} />
                  <textarea className="input-field text-[12.5px] leading-relaxed" rows={7} value={e.text} onChange={(ev) => setEmails((l) => l.map((x, k) => (k === i ? { ...x, text: ev.target.value } : x)))} />
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-[#98A2B3]">Signed “Michael Orizu, Founder”; replies go to michael@area-connector.com · <button type="button" className="text-[#059669] font-medium" onClick={() => setPreview(rowsFor()[i])}>Preview as sent</button> (saved wording)</span>
                    <button className="text-[11.5px] text-[#B42318]" onClick={() => setEmails((l) => l.filter((_, k) => k !== i))}>Don't send this one</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {preview && <EmailPreview row={preview} rows={rowsFor()} agents={agents} onOpen={setPreview} onClose={() => setPreview(null)} />}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button className="btn-ghost px-3 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 mr-auto" onClick={() => setPreview(rowsFor()[0])}><Mail size={13} /> Preview the emails</button>
        <button className="btn-ghost px-3 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!busy} onClick={() => decide(false)}>
          {busy === 'no' ? <Spinner size={12} /> : <X size={13} />} Turn down
        </button>
        <button className="btn-primary px-3 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!busy || !count} onClick={() => decide(true)}>
          {busy === 'yes' ? <Spinner size={12} /> : <Check size={13} />} Approve &amp; send {count}
        </button>
      </div>
    </div>
  );
}

// ── Comments ────────────────────────────────────────────────────────
function CommentRow({ c, onChanged }) {
  const [text, setText] = useState(c.reply || '');
  const [busy, setBusy] = useState('');
  const act = async (kind) => {
    setBusy(kind);
    try {
      const { data } = await (kind === 'send' ? aiTeamAPI.replyComment(c._id, text) : aiTeamAPI.skipComment(c._id));
      toast.success(kind === 'send' ? 'Reply posted' : 'Skipped');
      onChanged(data.comment);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const tone = { replied: ['Answered', '#067647', '#ECFDF3'], waiting: ['Needs you', '#B54708', '#FFFAEB'], skipped: ['Skipped', '#475467', '#F2F4F7'], failed: ['Failed', '#B42318', '#FEF3F2'] }[c.status] || ['', '#475467', '#F2F4F7'];
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold text-white" style={{ background: c.platform === 'instagram' ? '#E1306C' : '#1877F2' }}>{c.platform === 'instagram' ? 'Instagram' : 'Facebook'}</span>
        <span className="text-[13px] font-semibold text-[#101828]">{c.from}</span>
        {c.lead && <Pill tone="#6941C6" bg="#F4F3FF">Possible lead</Pill>}
        <Pill tone={tone[1]} bg={tone[2]}>{tone[0]}</Pill>
        <span className="text-[11.5px] text-[#98A2B3] ml-auto">{ago(c.at || c.createdAt)}</span>
        {c.postUrl && <a href={c.postUrl} target="_blank" rel="noreferrer" className="text-[#98A2B3] hover:text-[#101828]" title="Open the post"><ExternalLink size={13} /></a>}
      </div>
      <p className="mt-1 text-[13px] text-[#344054] break-words">“{c.text}”</p>
      {c.status === 'replied' && <p className="mt-1.5 text-[12.5px] text-[#475467] pl-3" style={{ borderLeft: '2px solid #ec4899' }}><b className="text-[#ec4899]">{c.repliedBy === 'ada' ? 'Ada' : 'You'}:</b> {c.reply}</p>}
      {['waiting', 'failed'].includes(c.status) && (
        <div className="mt-2 space-y-2">
          {c.why && <p className="text-[11.5px] text-[#B54708]">{c.why}</p>}
          <textarea className="input-field text-[12.5px]" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply…" />
          <div className="flex justify-end gap-2">
            <button className="btn-ghost px-2.5 py-1 rounded-lg text-[12px] disabled:opacity-50" disabled={!!busy} onClick={() => act('skip')}>{busy === 'skip' ? <Spinner size={12} /> : 'Skip'}</button>
            <button className="btn-primary px-3 py-1 rounded-lg text-[12px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!busy || !text.trim()} onClick={() => act('send')}>{busy === 'send' ? <Spinner size={12} /> : <Send size={12} />} Post reply</button>
          </div>
        </div>
      )}
      {c.status === 'skipped' && c.why && <p className="mt-1 text-[11.5px] text-[#98A2B3]">{c.why}</p>}
    </div>
  );
}

function CommentsTab() {
  const [status, setStatus] = useState('waiting');
  const [data, setData] = useState(null);
  const load = useCallback(() => aiTeamAPI.comments(status ? { status } : {}).then(({ data: d }) => setData(d)).catch((e) => toast.error(errMsg(e))), [status]);
  useEffect(() => { load(); }, [load]);
  const paged = usePaged(data?.items || [], 15);
  const n = (k) => data?.counts?.[k] || 0;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {[['waiting', 'Needs you'], ['replied', 'Answered by Ada or you'], ['skipped', 'Skipped'], ['failed', 'Failed'], ['', 'All']].map(([k, l]) => (
          <button key={k || 'all'} onClick={() => setStatus(k)} className="rounded-full px-3 py-1 text-[12px] font-medium"
            style={status === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>{l}{k ? ` · ${n(k)}` : ''}</button>
        ))}
      </div>
      <div className="glass-card divide-y divide-[#F2F4F7]">
        {!data ? <div className="flex justify-center py-8"><Spinner size={18} /></div>
          : paged.rows.length ? paged.rows.map((c) => <CommentRow key={c._id} c={c} onChanged={(x) => setData((d) => ({ ...d, items: d.items.map((y) => (y._id === x._id ? x : y)) }))} />)
            : <p className="px-4 py-10 text-center text-[13px] text-[#667085]">{status === 'waiting' ? 'Nothing waiting. Ada answers comments every 20 minutes and only leaves touchy ones for you.' : 'No comments here yet.'}</p>}
      </div>
      <Pager paged={paged} label="comments" />
    </div>
  );
}

// ── Team memory ─────────────────────────────────────────────────────
function Memory({ agents }) {
  const [items, setItems] = useState(null);
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  const [busy, setBusy] = useState(false);
  const paged = usePaged(items ? [...items.map((x, i) => ({ ...x, i }))].reverse() : [], 8);
  useEffect(() => { aiTeamAPI.memory().then(({ data }) => setItems(data.items)).catch(() => setItems([])); }, []);
  const who = (k) => agents.find((a) => a.key === k);
  const add = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try { setItems((await aiTeamAPI.remember(text, agent || undefined)).data.items); setText(''); toast.success('The team will remember that'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const forget = async (i) => {
    try { setItems((await aiTeamAPI.forget(i)).data.items); } catch (e) { toast.error(errMsg(e)); }
  };
  const BY = { call: 'from a call', funmi: 'Funmi\'s audit', michael: 'you' };
  return (
    <div className="glass-card p-3">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center mb-3">
        <select className="input-field sm:!w-40 text-[13px]" value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="">Everyone</option>
          {agents.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}
        </select>
        <input className="input-field flex-1 text-[13px]" placeholder="A rule or lesson, e.g. “Never pitch government agencies”" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <button className="btn-primary px-3 py-2 rounded-lg text-[13px] disabled:opacity-50" disabled={busy || !text.trim()} onClick={add}>{busy ? <Spinner size={14} /> : 'Remember'}</button>
      </div>
      {items === null ? <div className="flex justify-center py-4"><Spinner size={16} /></div> : items.length ? (
        <div className="divide-y divide-[#F2F4F7]">
          {paged.rows.map((m) => {
            const a = who(m.agent);
            return (
              <div key={m.i} className="flex items-start gap-2.5 py-2 group">
                {a ? <Avatar agent={a} size={22} /> : <span className="w-[22px] h-[22px] rounded-full bg-[#F2F4F7] flex items-center justify-center flex-shrink-0"><Users size={11} className="text-[#667085]" /></span>}
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] text-[#344054]">{m.text}</p>
                  <p className="text-[11px] text-[#98A2B3]">{BY[m.by] || m.by} · {ago(m.at)}</p>
                </div>
                <button className="text-[#98A2B3] hover:text-[#B42318] p-1" title="Forget this" onClick={() => forget(m.i)}><X size={13} /></button>
              </div>
            );
          })}
        </div>
      ) : <p className="py-4 text-center text-[12.5px] text-[#667085]">Nothing yet. Decisions from calls, your instructions and Funmi's lessons collect here.</p>}
      <Pager paged={paged} label="memories" />
    </div>
  );
}

// ── Reports ─────────────────────────────────────────────────────────
function Report({ r, agents }) {
  const who = (k) => agents.find((a) => a.key === k) || { name: k, color: '#98A2B3', role: '' };
  const [open, setOpen] = useState(false);
  return (
    <div className="glass-card overflow-hidden">
      <button className="w-full text-left px-4 py-3 flex items-start gap-3" onClick={() => setOpen((o) => !o)}>
        <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: r.kind === 'morning' ? '#FFFAEB' : '#F4F3FF', color: r.kind === 'morning' ? '#B54708' : '#6941C6' }}>
          {r.kind === 'morning' ? <Sunrise size={17} /> : <Users size={17} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[#101828]">{r.title}</p>
          <p className="text-[12.5px] text-[#475467] line-clamp-2">{r.headline}</p>
        </div>
        <ChevronDown size={15} className={`text-[#98A2B3] mt-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          {r.kind === 'standup' ? (
            <>
              <div className="space-y-2.5">
                {(r.transcript || []).map((l, i) => {
                  const a = who(l.agent);
                  return (
                    <div key={i} className="flex gap-2.5">
                      <Avatar agent={a} size={28} />
                      <div className="rounded-2xl rounded-tl-sm px-3 py-2 text-[13px] text-[#344054] max-w-[85%]" style={{ background: `${a.color}12`, border: `1px solid ${a.color}30` }}>
                        <span className="block text-[11.5px] font-semibold" style={{ color: a.color }}>{a.name}</span>{l.text}
                      </div>
                    </div>
                  );
                })}
              </div>
              {!!r.actions?.length && (
                <div className="mt-4 rounded-lg p-3" style={{ background: '#F9FAFB' }}>
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#667085] mb-1.5">Agreed actions</p>
                  {r.actions.map((x, i) => <p key={i} className="text-[12.5px] text-[#344054]"><b style={{ color: who(x.agent).color }}>{who(x.agent).name}:</b> {x.title}</p>)}
                </div>
              )}
            </>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(r.sections || []).map((s) => {
                const a = who(s.agent);
                return (
                  <div key={s.agent} className="rounded-xl p-3" style={{ border: '1px solid #EAECF0', borderLeft: `3px solid ${a.color}` }}>
                    <div className="flex items-center gap-2 mb-1.5"><Avatar agent={a} size={24} /><span className="text-[13px] font-semibold text-[#101828]">{a.name}</span><span className="text-[11.5px] text-[#667085]">{a.role}</span></div>
                    {[['Done', s.did, '#344054'], ['Today', s.plan, '#344054'], ['Numbers', s.numbers, '#344054'], ['Needs you', s.blockers, '#B42318']].map(([label, list, color]) => (list?.length ? (
                      <div key={label} className="mt-1.5">
                        <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: label === 'Needs you' ? '#B42318' : '#98A2B3' }}>{label}</p>
                        <ul className="list-disc ml-4 text-[12.5px]" style={{ color }}>{list.map((x, i) => <li key={i}>{x}</li>)}</ul>
                      </div>
                    ) : null))}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-[11px] text-[#98A2B3]">{lagos(r.createdAt, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} Lagos{r.emailedTo?.length ? ` · emailed to ${r.emailedTo.join(', ')}` : ''}{r.ai ? '' : ' · written without AI'}</p>
        </div>
      )}
    </div>
  );
}

// ── Results ─────────────────────────────────────────────────────────
// Outcomes, not activity (server GET /ai-team/results): what happened to the
// emails, the sales pipeline, sign-ups and demos that followed, customers,
// social and articles, and how fast each agent works. Opens aren't tracked,
// so emails are judged by delivery and what follows.
const secs = (n) => (n == null ? '–' : n < 60 ? `${Math.round(n)}s` : n < 3600 ? `${Math.round(n / 60)} min` : `${(n / 3600).toFixed(1)} h`);
const num = (n) => (n == null ? '–' : Number(n).toLocaleString('en-GB'));
const pctOf = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');

function ResultStat({ icon: Icon, color, label, value, sub }) {
  return (
    <div className="glass-card px-3.5 py-3" style={{ borderTop: `3px solid ${color}` }}>
      <div className="flex items-center gap-1.5 text-[11.5px] text-[#667085]"><Icon size={13} style={{ color }} />{label}</div>
      <div className="mt-1 text-[22px] leading-none font-semibold text-[#101828]">{value}</div>
      {sub && <div className="mt-1 text-[11.5px] text-[#667085]">{sub}</div>}
    </div>
  );
}
function Mini({ v, l, tone = '#101828' }) {
  return <div className="min-w-0"><div className="text-[17px] font-semibold leading-tight tabular-nums" style={{ color: tone }}>{v}</div><div className="text-[11px] text-[#667085] leading-tight">{l}</div></div>;
}
function ResultBox({ icon: Icon, color, title, hint, children }) {
  return (
    <div className="glass-card p-4 min-w-0">
      <div className="mb-3">
        <p className="text-[11.5px] font-semibold uppercase tracking-wide inline-flex items-center gap-1.5" style={{ color }}><Icon size={13} />{title}</p>
        {hint && <p className="text-[11.5px] text-[#98A2B3] mt-0.5">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function ResultsTab({ agents }) {
  const [days, setDays] = useState(7);
  const [r, setR] = useState(null);
  useEffect(() => {
    let live = true;
    setR(null);
    aiTeamAPI.results(days).then(({ data }) => { if (live) setR(data); }).catch((e) => toast.error(errMsg(e)));
    return () => { live = false; };
  }, [days]);
  const toggle = (
    <div className="tabs">
      {[7, 30].map((d) => <button key={d} className="tab" style={days === d ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined} onClick={() => setDays(d)}>{d} days</button>)}
    </div>
  );
  const who = (k) => agents.find((a) => a.key === k);
  return (
    <section>
      <SectionTitle title="What the team's work produced" hint="Outcomes, not activity: what happened to every email, the sign-ups and demos that followed, customers, posts and articles, and how fast each agent works. The team reads these numbers in every meeting." right={toggle} />
      {!r ? <div className="flex justify-center py-16"><Spinner size={22} /></div> : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
            <ResultStat icon={Mail} color="#2E90FA" label="Emails sent by the team" value={num(r.emails?.total)} sub={`${num(r.emails?.delivered)} delivered · ${num(r.emails?.bounced)} bounced · opens not tracked`} />
            <ResultStat icon={Target} color="#7C3AED" label="Prospects pitched / found" value={`${num(r.sales?.emailed)} / ${num(r.sales?.found)}`} sub={`${num(r.sales?.interested)} interested · ${num(r.sales?.converted)} converted`} />
            <ResultStat icon={UserPlus} color="#12B76A" label="Sign-ups · demos" value={`${num(r.outcomes?.signups)} · ${num(r.outcomes?.demos)}`} sub={`${num(r.outcomes?.fromEmailed?.signups)} sign-ups and ${num(r.outcomes?.fromEmailed?.demos)} demos from emailed prospects`} />
            <ResultStat icon={Megaphone} color="#ec4899" label="Posts and articles" value={num((r.social?.posted || 0) + (r.content?.articles?.length || 0))} sub={`${num((r.social?.reactions || 0) + (r.social?.comments || 0) + (r.social?.likes || 0))} social engagements · ${num(r.content?.views)} article views`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ResultBox icon={Mail} color="#175CD3" title="Emails, by job" hint="Delivered and bounced come from the email provider. Opens aren't tracked, so emails are judged by delivery and what follows.">
              {r.emails?.byJob?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12px]">
                    <thead><tr className="text-[10.5px] text-[#98A2B3] uppercase tracking-wide text-left"><th className="py-1.5 font-semibold">Job</th><th className="text-right font-semibold">Sent</th><th className="text-right font-semibold">Delivered</th><th className="text-right font-semibold">Bounced</th></tr></thead>
                    <tbody className="divide-y divide-[#F2F4F7]">
                      {r.emails.byJob.map((j) => {
                        const a = who(j.agent);
                        return (
                          <tr key={`${j.agent}-${j.job}`}>
                            <td className="py-2 pr-2"><span className="inline-flex items-center gap-2">{a && <Avatar agent={a} size={20} />}<span className="font-semibold text-[#101828]">{j.label || j.job}</span>{a && <span className="text-[#98A2B3]">· {a.name}</span>}</span></td>
                            <td className="text-right tabular-nums">{num(j.sent)}</td>
                            <td className="text-right tabular-nums">{num(j.delivered)} <span className="text-[#98A2B3]">({pctOf(j.delivered, j.sent)})</span></td>
                            <td className={`text-right tabular-nums ${j.bounced ? 'text-[#B42318] font-semibold' : ''}`}>{num(j.bounced)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <p className="py-6 text-center text-[12.5px] text-[#667085]">No emails sent in this period.</p>}
            </ResultBox>

            <ResultBox icon={Timer} color="#B54708" title="Speed and reliability" hint="How long work waits before it starts, how long it takes, and how much of it succeeds.">
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead><tr className="text-[10.5px] text-[#98A2B3] uppercase tracking-wide text-left"><th className="py-1.5 font-semibold">Agent</th><th className="text-right font-semibold">Done</th><th className="text-right font-semibold">Failed</th><th className="text-right font-semibold">Success</th><th className="text-right font-semibold">Starts in</th><th className="text-right font-semibold">Takes</th><th className="text-right font-semibold" title="Work agreed in meetings: done / still open">Agreed</th></tr></thead>
                  <tbody className="divide-y divide-[#F2F4F7]">
                    {agents.map((a) => {
                      const x = r.speed?.[a.key] || {};
                      return (
                        <tr key={a.key}>
                          <td className="py-2 pr-2"><span className="inline-flex items-center gap-2"><Avatar agent={a} size={20} /><span className="font-semibold text-[#101828]">{a.name}</span></span></td>
                          <td className="text-right tabular-nums">{num(x.done ?? 0)}</td>
                          <td className={`text-right tabular-nums ${x.failed ? 'text-[#B42318]' : ''}`}>{num(x.failed ?? 0)}</td>
                          <td className={`text-right tabular-nums ${x.successRate != null && x.successRate < 90 ? 'text-[#B42318] font-semibold' : 'text-[#067647]'}`}>{x.successRate != null ? `${x.successRate}%` : '–'}</td>
                          <td className="text-right tabular-nums">{secs(x.medianStartSec)}</td>
                          <td className="text-right tabular-nums">{secs(x.medianRunSec)}</td>
                          <td className="text-right tabular-nums">{num(x.agreedDone ?? 0)} <span className="text-[#98A2B3]">/ {num(x.agreedOpen ?? 0)} open</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </ResultBox>

            <ResultBox icon={Target} color="#6941C6" title="Sales pipeline">
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                <Mini v={num(r.sales?.found)} l="prospects found" />
                <Mini v={num(r.sales?.emailed)} l="pitched" />
                <Mini v={num(r.sales?.followedUp)} l="followed up" />
                <Mini v={num(r.sales?.interested)} l="interested" tone="#6941C6" />
                <Mini v={num(r.sales?.converted)} l="converted" tone="#067647" />
              </div>
              <div className="mt-3 pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-[#F2F4F7]">
                <Mini v={num(r.outcomes?.signups)} l="sign-ups" tone="#067647" />
                <Mini v={num(r.outcomes?.demos)} l="demos booked" tone="#067647" />
                <Mini v={num(r.outcomes?.fromEmailed?.signups)} l="sign-ups we'd emailed" />
                <Mini v={num(r.outcomes?.fromEmailed?.demos)} l="demos we'd emailed" />
              </div>
            </ResultBox>

            <ResultBox icon={HeartHandshake} color="#ec4899" title="Customers, social and content">
              <div className="grid grid-cols-3 gap-3">
                <Mini v={num(r.customers?.checkIns)} l="customer check-ins" />
                <Mini v={num(r.customers?.sites)} l="sites reached" />
                <Mini v={num(r.customers?.quiet)} l="quiet sites" tone={r.customers?.quiet ? '#B54708' : '#101828'} />
                <Mini v={num(r.social?.posted)} l="posts" />
                <Mini v={num(r.social?.failed)} l="posts failed" tone={r.social?.failed ? '#B42318' : '#101828'} />
                <Mini v={num((r.social?.reactions || 0) + (r.social?.likes || 0))} l={`reactions & likes · ${num(r.social?.comments)} comments`} />
                <Mini v={num(r.content?.articles?.length || 0)} l="articles" />
                <Mini v={num(r.content?.views)} l="article views" />
              </div>
              {!!r.content?.articles?.length && (
                <ul className="mt-3 pt-3 space-y-1 text-[12px] border-t border-[#F2F4F7]">
                  {r.content.articles.map((a) => <li key={a.url || a.title} className="truncate">{a.url ? <a href={a.url} target="_blank" rel="noreferrer" className="text-[#175CD3] hover:underline">{a.title}</a> : a.title} <span className="text-[#98A2B3]">· {num(a.views)} views</span></li>)}
                </ul>
              )}
            </ResultBox>
          </div>
          {r.since && <p className="mt-3 text-[11px] text-[#98A2B3]">Since {lagos(r.since, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} Lagos</p>}
        </>
      )}
    </section>
  );
}

// ── Page ────────────────────────────────────────────────────────────
// Michael hands out work: to one agent or the whole team, optionally by
// when. It starts now; the list below follows it to done.
function GiveTask({ agents, onGiven }) {
  const [to, setTo] = useState('team');
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);
  const give = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const { data } = await aiTeamAPI.assign({ to, text: text.trim(), due: due.trim() || undefined });
      const names = [...new Set(data.tasks.map((t) => agents.find((a) => a.key === t.agent)?.name || t.agent))];
      toast.success(`${names.join(' and ')} ${names.length === 1 ? 'is' : 'are'} on it`);
      setText(''); setDue(''); onGiven?.();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const chip = (k, label, color) => (
    <button key={k} onClick={() => setTo(k)} className="rounded-full pl-1 pr-3 py-1 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition"
      style={to === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#344054', border: '1px solid #EAECF0' }}>
      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white" style={{ background: color }}>{label[0]}</span>{label}
    </button>
  );
  return (
    <div className="glass-card p-4 sm:p-5">
      <p className="text-[12px] font-semibold text-[#667085] mb-2">Who's it for?</p>
      <div className="flex flex-wrap gap-1.5">
        {chip('team', 'Whole team', '#101828')}
        {agents.map((a) => chip(a.key, a.name, a.color))}
      </div>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) give(); }}
        placeholder={to === 'team' ? 'e.g. Get 3 demos booked with Lekki facility managers this week' : `What should ${agents.find((a) => a.key === to)?.name || 'they'} do?`}
        className="input-field mt-3 w-full text-[13.5px] resize-y" />
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
        <input value={due} onChange={(e) => setDue(e.target.value)} placeholder="By when? (optional, e.g. Friday)" className="input-field sm:!w-64 text-[13px]" />
        <p className="text-[11.5px] text-[#98A2B3] flex-1">{to === 'team' ? 'Split between the right people and started now.' : 'Starts now. You get their report when it\'s done.'}</p>
        <button className="btn-primary px-4 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5 justify-center disabled:opacity-50" disabled={busy || !text.trim()} onClick={give}>{busy ? <Spinner size={14} /> : <Send size={14} />} Give task</button>
      </div>
    </div>
  );
}

function TaskList({ rows, agentOf, onOpen, empty }) {
  if (!rows.length) return <p className="glass-card px-4 py-10 text-center text-[13px] text-[#667085]">{empty}</p>;
  return (
    <div className="glass-card divide-y divide-[#F2F4F7]">
      {rows.map((t) => {
        const a = agentOf[t.agent] || { name: t.agent, color: '#98A2B3' };
        const [label, tone, bg] = TASK_STATUS[t.status] || TASK_STATUS.queued;
        return (
          <button key={t._id} onClick={() => onOpen(t._id)} className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#F9FAFB]">
            <Avatar agent={a} size={28} pulse={t.status === 'running'} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 flex-wrap"><span className="text-[13px] font-semibold text-[#101828]">{a.name}</span><Pill tone={tone} bg={bg}>{label}</Pill>{t.input?.due && <span className="text-[11.5px] text-[#B54708]">by {t.input.due}</span>}</span>
              <span className="block text-[13px] text-[#344054] mt-0.5">{t.title}</span>
              {(t.summary || t.error) && <span className={`block text-[12px] mt-0.5 line-clamp-2 ${t.error ? 'text-[#B42318]' : 'text-[#667085]'}`}>{t.error || t.summary}</span>}
            </span>
            <span className="text-[11.5px] text-[#98A2B3] whitespace-nowrap">{ago(t.finishedAt || t.startedAt || t.createdAt)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Rule({ agents, onSaved }) {
  const [to, setTo] = useState('team');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try { await aiTeamAPI.instruct({ to, text: text.trim(), now: false }); toast.success('Added to what the team remembers'); setText(''); onSaved?.(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="glass-card p-3 flex flex-col sm:flex-row gap-2 sm:items-center mb-3">
      <select className="input-field sm:!w-44 text-[13px]" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="team">Everyone</option>
        {agents.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}
      </select>
      <input className="input-field flex-1 text-[13px]" placeholder="A standing rule, e.g. “Never pitch estates outside Lagos”" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
      <button className="btn-primary px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5 justify-center disabled:opacity-50" disabled={busy || !text.trim()} onClick={save}>{busy ? <Spinner size={14} /> : <Check size={14} />} Add rule</button>
    </div>
  );
}

const SECTIONS = [
  { key: 'overview', label: 'Overview', icon: Activity },
  { key: 'results', label: 'Results', icon: Target },
  { key: 'tasks', label: 'Tasks', icon: ListChecks },
  { key: 'inbox', label: 'Inbox', icon: Inbox },
  { key: 'reports', label: 'Reports', icon: FileText },
  { key: 'memory', label: 'Memory', icon: Brain },
];

export default function AiTeam() {
  const navigate = useNavigate();
  const { section: raw } = useParams();
  const section = SECTIONS.some((x) => x.key === raw) ? raw : 'overview';
  const [data, setData] = useState(null);
  const [inboxTab, setInboxTab] = useState('approvals');
  const [feed, setFeed] = useState([]);
  const [filter, setFilter] = useState('');
  const [approvals, setApprovals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [mine, setMine] = useState([]);
  const [reports, setReports] = useState([]);
  const [holding, setHolding] = useState('');
  const [taskOpen, setTaskOpen] = useState(null);
  const [dept, setDept] = useState(null);
  const [pulses, setPulses] = useState({});
  const [version, setVersion] = useState(0);
  const [memVersion, setMemVersion] = useState(0);
  const { subscribe, connected } = useSocket() || {};
  const [taskFilter, setTaskFilter] = useState('');
  const shownTasks = taskFilter ? tasks.filter((t) => t.status === taskFilter) : tasks;
  const tasksPaged = usePaged(shownTasks, 20);
  const minePaged = usePaged(mine, 8);
  const approvalsPaged = usePaged(approvals, 5);
  const reportsPaged = usePaged(reports, 10);

  const load = useCallback(async () => {
    try {
      const [o, f, ap] = await Promise.all([aiTeamAPI.overview(), aiTeamAPI.activity({ limit: 200, ...(filter ? { agent: filter } : {}) }), aiTeamAPI.tasks({ status: 'needs_approval' })]);
      setData(o.data); setFeed(f.data.items); setApprovals(ap.data.items);
    } catch (e) { toast.error(errMsg(e)); }
  }, [filter]);
  const loadTab = useCallback(async () => {
    try {
      if (section === 'tasks') {
        const [all, given] = await Promise.all([aiTeamAPI.tasks({ limit: 200 }), aiTeamAPI.tasks({ source: 'admin', limit: 40 })]);
        setTasks(all.data.items); setMine(given.data.items);
      }
      if (section === 'reports') setReports((await aiTeamAPI.reports()).data.items);
    } catch (e) { toast.error(errMsg(e)); }
  }, [section]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadTab(); }, [loadTab]);
  // Live: the server pushes every step ('team:event'); a packet runs down the
  // agent's line and the numbers refresh. Polling is only the fallback.
  const refreshSoon = useRef(null);
  const loadRef = useRef(load); loadRef.current = load;
  const loadTabRef = useRef(loadTab); loadTabRef.current = loadTab;
  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe('team:event', (ev) => {
      const agent = ev.activity?.agent || ev.task?.agent || ev.subagent?.parent;
      if (agent && agent !== 'you') setPulses((p) => ({ ...p, [agent]: Date.now() }));
      if (ev.type === 'activity' && ev.activity && (!filter || ev.activity.agent === filter)) {
        setFeed((f) => (f.some((x) => x._id === ev.activity._id) ? f : [ev.activity, ...f].slice(0, 200)));
      }
      clearTimeout(refreshSoon.current);
      refreshSoon.current = setTimeout(() => { loadRef.current(); loadTabRef.current(); setVersion((v) => v + 1); }, 700);
    });
  }, [subscribe, filter]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') { load(); if (section === 'tasks') loadTab(); } }, connected ? 30000 : 8000);
    return () => clearInterval(t);
  }, [load, loadTab, section, connected]);

  const agents = data?.agents || [];
  const agentOf = useMemo(() => Object.fromEntries(agents.map((a) => [a.key, a])), [agents]);
  const go = (k) => navigate(k === 'overview' ? '/team' : `/team/${k}`);

  const pause = async (a) => {
    try { await aiTeamAPI.settings({ paused: { [a.key]: a.state !== 'paused' } }); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const autopilot = async (a) => {
    if (!a.autopilot && !window.confirm(`Put ${a.name} on autopilot? Funmi still reads every email first; the ones she passes go out without waiting for your OK.`)) return;
    try { await aiTeamAPI.settings({ autopilot: { [a.key]: !a.autopilot } }); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const hold = async (kind) => {
    setHolding(kind);
    try {
      const { data: d } = await aiTeamAPI.meeting(kind);
      toast.success(kind === 'morning' ? 'Morning report written' : `Standup held: ${d.report.actions?.length || 0} actions agreed`);
      go('reports'); setReports((await aiTeamAPI.reports()).data.items); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setHolding(''); }
  };

  if (!data) return <div className="flex justify-center py-24"><Spinner size={28} /></div>;
  const working = agents.filter((a) => a.state === 'working').length;
  const tabStyle = (on) => (on ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined);
  const openMine = mine.filter((t) => ['queued', 'running', 'needs_approval', 'approved'].includes(t.status)).length;

  return (
    <div>
      {/* ── Header: who they are, status, the two things you do most ── */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h1 className="text-[20px] font-semibold text-[#101828]">AI team</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
            <Pill tone={data.enabled ? '#067647' : '#B42318'} bg={data.enabled ? '#ECFDF3' : '#FEF3F2'}><Bot size={11} />{data.enabled ? (working ? `${working} working now` : 'On duty · all on standby') : 'Switched off (TEAM_ENABLED=off)'}</Pill>
            <Pill tone={data.ai ? '#067647' : '#B54708'} bg={data.ai ? '#ECFDF3' : '#FFFAEB'}><Zap size={11} />{data.ai ? 'Gemini on' : 'Gemini off'}</Pill>
            {!!data.waiting && <button onClick={() => { setInboxTab('approvals'); go('inbox'); }}><Pill tone="#B54708" bg="#FFFAEB"><Inbox size={11} />{data.waiting} waiting for your OK</Pill></button>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-[#344054] bg-white hover:bg-[#F9FAFB] inline-flex items-center gap-1.5" style={{ border: '1px solid #D0D5DD' }} onClick={() => go('tasks')}><Plus size={14} /> Give a task</button>
          <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 hover:brightness-110" style={{ background: '#12B76A', boxShadow: '0 4px 14px rgba(18,183,106,.35)' }} onClick={() => navigate('/team/call')}><Phone size={14} /> Call the team</button>
        </div>
      </div>

      <div className="tabs mb-5 overflow-x-auto">
        {SECTIONS.map(({ key, label, icon: Icon }) => (
          <button key={key} className="tab inline-flex items-center gap-1.5 whitespace-nowrap" style={tabStyle(section === key)} onClick={() => go(key)}>
            <Icon size={13} /> {label}
            {key === 'inbox' && !!approvals.length && <span className="ml-0.5 rounded-full px-1.5 text-[10.5px] font-bold text-white" style={{ background: '#F79009' }}>{approvals.length}</span>}
            {key === 'tasks' && !!openMine && <span className="ml-0.5 rounded-full px-1.5 text-[10.5px] font-bold text-white" style={{ background: '#175CD3' }}>{openMine}</span>}
          </button>
        ))}
      </div>

      {/* ── Overview: the floor, the numbers, what's happening ─────── */}
      {section === 'overview' && (
        <>
          <section className="mb-8">
            <Office agents={agents} metrics={data.metrics} pulses={pulses} feed={feed} connected={connected} onOpen={setDept}
              description={`Nine AI agents working around the clock. Morning report at ${data.schedule.morning}, standup at ${data.schedule.standup} (Lagos). Tap a desk to see that agent's work.`}
              actions={(
                <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-[#344054] bg-white hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 disabled:opacity-50" style={{ border: '1px solid #D0D5DD' }} disabled={!!holding} onClick={() => hold('morning')}>{holding === 'morning' ? <Spinner size={14} /> : <Sunrise size={14} />} Morning report now</button>
              )} />
          </section>
          <section className="mb-8">
            <SectionTitle title="The numbers" hint="Where the company stands right now, from the live database." />
            <Metrics m={data.metrics} />
          </section>
          {data.ranks && (
            <section className="mb-8">
              <SectionTitle title="Ranks" hint={`Sign-ups only. Every evening Emeka promotes whoever brought sign-ups and demotes whoever didn't: ${data.ranks.ladder.join(' → ')}.`} />
              <Ranks r={data.ranks} agents={agents} onOpen={setDept} />
            </section>
          )}
          {data.usage && (
            <section className="mb-8">
              <SectionTitle title="What the AI costs" hint={`Every AI call the team makes, priced at Google's rates (₦${data.usage.rate.toLocaleString()} to the dollar). Tracking since ${data.usage.trackingSince}.`} />
              <AiCost u={data.usage} />
            </section>
          )}
          {data.playbook && (
            <section className="mb-8">
              <SectionTitle title="The playbook" hint={`What our own results say, rewritten every morning at 07:00 by Bayo (last ${new Date(data.playbook.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}). Every agent reads it before they work.`} />
              <Playbook p={data.playbook} />
            </section>
          )}
          <section>
            <SectionTitle title="Live feed" hint="Every step the team takes, as it happens." />
            <Feed items={feed} agents={agents} filter={filter} setFilter={setFilter} onTask={setTaskOpen} />
          </section>
        </>
      )}

      {/* ── Results: what the work produced ─────────────────────────── */}
      {section === 'results' && <ResultsTab agents={agents} />}

      {/* ── Tasks: give work, follow it ─────────────────────────────── */}
      {section === 'tasks' && (
        <>
          <section className="mb-8">
            <SectionTitle title="Give a task" hint="Tell one agent or the whole team what to do. It starts straight away." />
            <GiveTask agents={agents} onGiven={loadTab} />
          </section>
          <section className="mb-8">
            <SectionTitle title="Tasks you gave" hint="Follow them to done. Tap one for the report." />
            <TaskList rows={minePaged.rows} agentOf={agentOf} onOpen={setTaskOpen} empty="Nothing yet. Give the team a task above." />
            <Pager paged={minePaged} label="tasks" />
          </section>
          <section>
            <SectionTitle title="Everything the team is doing" hint="Scheduled work, tasks from calls and handoffs between agents." />
            <div className="flex flex-wrap gap-1.5 mb-3">
              {[['', 'All'], ['running', 'Working'], ['queued', 'Queued'], ['done', 'Done'], ['needs_approval', 'Needs your OK'], ['failed', 'Failed']].map(([k, l]) => (
                <button key={k || 'all'} onClick={() => setTaskFilter(k)} className="rounded-full px-3 py-1 text-[12px] font-medium"
                  style={taskFilter === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>{l} · {k ? tasks.filter((t) => t.status === k).length : tasks.length}</button>
              ))}
            </div>
            <TaskList rows={tasksPaged.rows} agentOf={agentOf} onOpen={setTaskOpen} empty={`No tasks${taskFilter ? ' with this status' : ''}.`} />
            <Pager paged={tasksPaged} label="tasks" />
          </section>
        </>
      )}

      {/* ── Inbox: what needs you ───────────────────────────────────── */}
      {section === 'inbox' && (
        <>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {[['approvals', `Needs your OK${approvals.length ? ` · ${approvals.length}` : ''}`, Inbox], ['emails', 'Emails', Mail], ['comments', 'Comments', MessageCircle]].map(([k, l, Icon]) => (
              <button key={k} onClick={() => setInboxTab(k)} className="rounded-full px-3 py-1.5 text-[12.5px] font-medium inline-flex items-center gap-1.5"
                style={inboxTab === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}><Icon size={13} /> {l}</button>
            ))}
          </div>
          {inboxTab === 'approvals' && (
            <div className="space-y-3">
              {approvals.length ? approvalsPaged.rows.map((t) => {
                const agent = agentOf[t.agent] || { name: t.agent, color: '#98A2B3', role: '' };
                return t.input?.rules || t.job === 'posting-rules'
                  ? (t.input?.rules ? <RulesRequest key={t._id} task={t} agent={agent} onDone={() => { load(); }} /> : null)
                  : <Approval key={t._id} task={t} agents={agents} agent={agent} onDone={() => { load(); }} />;
              })
                : <p className="glass-card px-4 py-10 text-center text-[13px] text-[#667085]">Nothing waiting. Emails Funmi isn't sure about (or every email, for an agent off autopilot) show up here, along with any change to the posting rules Ada asks for.</p>}
              <Pager paged={approvalsPaged} label="batches" />
            </div>
          )}
          {inboxTab === 'emails' && <EmailsTab agents={agents} onGoApprove={() => setInboxTab('approvals')} />}
          {inboxTab === 'comments' && <CommentsTab />}
        </>
      )}

      {/* ── Reports ─────────────────────────────────────────────────── */}
      {section === 'reports' && (
        <section>
          <SectionTitle title="Reports & standups" hint={`Morning report at ${data.schedule.morning}, standup at ${data.schedule.standup} (Lagos).`}
            right={<button className="btn-ghost px-2.5 py-1.5 rounded-lg text-[12px] inline-flex items-center gap-1 disabled:opacity-50" disabled={!!holding} onClick={() => hold('morning')}>{holding === 'morning' ? <Spinner size={13} /> : <Sunrise size={13} />} Morning report now</button>} />
          <div className="space-y-3">
            {reports.length ? reportsPaged.rows.map((r) => <Report key={r._id} r={r} agents={agents} />)
              : <p className="glass-card px-4 py-10 text-center text-[13px] text-[#667085]">The first morning report comes at {data.schedule.morning} and the first standup at {data.schedule.standup}. Or hold one now.</p>}
            <Pager paged={reportsPaged} label="reports" />
          </div>
        </section>
      )}

      {/* ── Memory: standing rules ──────────────────────────────────── */}
      {section === 'memory' && (
        <section>
          <SectionTitle title="What the team remembers" hint="Standing rules every agent reads before it thinks: yours, decisions from calls and Funmi's lessons. For one-off work, give a task instead." />
          <Rule agents={agents} onSaved={() => setMemVersion((v) => v + 1)} />
          <Memory key={memVersion} agents={agents} />
        </section>
      )}

      {dept && agentOf[dept] && (
        <Department agent={agentOf[dept]} version={version} onClose={() => setDept(null)} onTask={setTaskOpen}
          onRun={async (a, j) => { await aiTeamAPI.run(a.key, j.key); toast.success(`${a.name} is on it: ${j.title}`); load(); }}
          onPause={pause} onAutopilot={autopilot} />
      )}
      {taskOpen && <TaskDetail id={taskOpen} agents={agents} onClose={() => setTaskOpen(null)} />}
    </div>
  );
}
