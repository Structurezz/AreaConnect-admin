import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play, Pause, RefreshCw, Send, Check, X, Sunrise, Users, Zap, Activity, Inbox, ListChecks, FileText,
  TrendingUp, TrendingDown, Eye, UserPlus, CalendarCheck, Mail, Share2, ChevronDown, Bot, Phone, ShieldCheck, MessageCircle, ExternalLink,
} from 'lucide-react';
import { EmailsTab, EmailPreview, TaskDetail, Department, usePaged, Pager, SectionTitle } from '../components/aiTeam/Details';
import Office from '../components/aiTeam/Office';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import { aiTeamAPI } from '../api';
import Spinner from '../components/ui/Spinner';

// Admin → AI team: six AI agents (server services/team) working around the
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
  return (
    <>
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
        <p className="text-[13px] text-[#475467] whitespace-nowrap"><b className="text-[20px] text-[#101828]">{g.payingLagos}</b> / {g.target} · {g.daysLeft} days left</p>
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

// ── Page ────────────────────────────────────────────────────────────
export default function AiTeam() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('feed');
  const [feed, setFeed] = useState([]);
  const [filter, setFilter] = useState('');
  const [approvals, setApprovals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [running, setRunning] = useState('');
  const [holding, setHolding] = useState('');
  const [say, setSay] = useState({ to: 'team', text: '', now: true });
  const [sending, setSending] = useState(false);
  const [taskOpen, setTaskOpen] = useState(null);
  const [dept, setDept] = useState(null);
  const [pulses, setPulses] = useState({});
  const [version, setVersion] = useState(0);
  const { subscribe, connected } = useSocket() || {};
  const [taskFilter, setTaskFilter] = useState('');
  const shownTasks = taskFilter ? tasks.filter((t) => t.status === taskFilter) : tasks;
  const tasksPaged = usePaged(shownTasks, 20);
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
      if (tab === 'tasks') setTasks((await aiTeamAPI.tasks({ limit: 200 })).data.items);
      if (tab === 'reports') setReports((await aiTeamAPI.reports()).data.items);
    } catch (e) { toast.error(errMsg(e)); }
  }, [tab]);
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
    const t = setInterval(() => { if (document.visibilityState === 'visible') { load(); if (tab === 'tasks') loadTab(); } }, connected ? 30000 : 8000);
    return () => clearInterval(t);
  }, [load, loadTab, tab, connected]);

  const agents = data?.agents || [];
  const agentOf = useMemo(() => Object.fromEntries(agents.map((a) => [a.key, a])), [agents]);

  const run = async (a, j) => {
    setRunning(a.key);
    try { await aiTeamAPI.run(a.key, j.key); toast.success(`${a.name} is on it: ${j.title}`); setTimeout(load, 1500); } catch (e) { toast.error(errMsg(e)); } finally { setRunning(''); }
  };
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
      setTab('reports'); setReports((await aiTeamAPI.reports()).data.items); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setHolding(''); }
  };
  const send = async () => {
    if (!say.text.trim()) return;
    setSending(true);
    try {
      const { data: d } = await aiTeamAPI.instruct(say);
      toast.success(d.tasks?.length ? `Turned into ${d.tasks.length} task${d.tasks.length === 1 ? '' : 's'}` : 'Noted for the next standup');
      setSay((s) => ({ ...s, text: '' })); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setSending(false); }
  };

  if (!data) return <div className="flex justify-center py-24"><Spinner size={28} /></div>;
  const working = agents.filter((a) => a.state === 'working').length;
  const tabStyle = (k) => (tab === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined);

  return (
    <div>
      {/* ── Live operations ──────────────────────────────────────── */}
      <section className="mb-8">
        <Office agents={agents} metrics={data.metrics} pulses={pulses} feed={feed} connected={connected} onOpen={setDept}
          description={`Six AI agents working around the clock to get AreaConnector seen. Morning report at ${data.schedule.morning}, standup at ${data.schedule.standup} (Lagos), or call them any time. Funmi checks every email before it goes out.`}
          actions={(
          <>
            <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-[#344054] bg-white hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 disabled:opacity-50" style={{ border: '1px solid #D0D5DD' }} disabled={!!holding} onClick={() => hold('morning')}>{holding === 'morning' ? <Spinner size={14} /> : <Sunrise size={14} />} Morning report now</button>
            <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 hover:brightness-110" style={{ background: '#12B76A', boxShadow: '0 4px 14px rgba(18,183,106,.35)' }} onClick={() => navigate('/team/call')}><Phone size={14} /> Join standup call</button>
          </>
        )} />
        <div className="mt-4 glass-card px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px]">
          <span className="font-semibold text-[#101828]">Daily rhythm (Lagos)</span>
          {[['06:30', 'Ada checks the mix'], ['06:45', 'Kemi plans'], [data.schedule.morning, 'Morning report'], ['07:30', 'Article goes live'], [data.schedule.standup, 'Standup'], ['10:00', 'Tunde prospects'], ['11:45', 'Ngozi check-ins'], ['14:00', 'Bayo\'s moves'], ['17:30', 'Funmi audits the day']].map(([t, d]) => (
            <span key={t + d} className="text-[#475467]"><span className="tabular-nums text-[#98A2B3] mr-1">{t}</span>{d}</span>
          ))}
        </div>
      </section>

      {/* ── Overview ─────────────────────────────────────────────── */}
      <section className="mb-8">
        <SectionTitle title="Overview" hint="Where the company stands right now, from the live database."
          right={(
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <Pill tone={data.enabled ? '#067647' : '#B42318'} bg={data.enabled ? '#ECFDF3' : '#FEF3F2'}><Bot size={11} />{data.enabled ? `On duty 24/7 · ${working ? `${working} working now` : 'all on standby'}` : 'Team switched off (TEAM_ENABLED=off)'}</Pill>
              <Pill tone={data.ai ? '#067647' : '#B54708'} bg={data.ai ? '#ECFDF3' : '#FFFAEB'}><Zap size={11} />{data.ai ? 'Gemini on' : 'Gemini off'}</Pill>
              {!!data.waiting && <button onClick={() => setTab('approvals')}><Pill tone="#B54708" bg="#FFFAEB"><Inbox size={11} />{data.waiting} waiting for your OK</Pill></button>}
            </div>
          )} />
        <Metrics m={data.metrics} />
      </section>


      {/* ── Talk to the team ─────────────────────────────────────── */}
      <section className="mb-8">
        <SectionTitle title="Talk to the team" hint="An instruction to one agent or everyone. Act on it now, or it's raised at the next standup." />
        <div className="glass-card p-3 flex flex-col sm:flex-row gap-2 sm:items-center">
          <select className="input-field sm:!w-44 text-[13px]" value={say.to} onChange={(e) => setSay((s) => ({ ...s, to: e.target.value }))}>
            <option value="team">The whole team</option>
            {agents.map((a) => <option key={a.key} value={a.key}>{a.name} · {a.role}</option>)}
          </select>
          <input className="input-field flex-1 text-[13px]" placeholder="e.g. “Focus on facility managers in Lekki this week”" value={say.text}
            onChange={(e) => setSay((s) => ({ ...s, text: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') send(); }} />
          <label className="inline-flex items-center gap-1.5 text-[12px] text-[#475467] whitespace-nowrap">
            <input type="checkbox" className="accent-[#059669]" checked={say.now} onChange={(e) => setSay((s) => ({ ...s, now: e.target.checked }))} /> Act on it now
          </label>
          <button className="btn-primary px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5 justify-center disabled:opacity-50" disabled={sending || !say.text.trim()} onClick={send}>{sending ? <Spinner size={14} /> : <Send size={14} />} Send</button>
        </div>
      </section>

      {/* ── Team memory ──────────────────────────────────────────── */}
      <section className="mb-8">
        <SectionTitle title="What the team remembers" hint="Standing rules and lessons every agent reads before it thinks: your instructions, decisions from calls and Funmi's lessons. Remove anything that's no longer true." />
        <Memory agents={agents} />
      </section>

      {/* ── Work ─────────────────────────────────────────────────── */}
      <section>
        <SectionTitle title="Work" hint="Everything the team does, writes and needs from you." />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="tabs">
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('feed')} onClick={() => setTab('feed')}><Activity size={13} /> Live feed</button>
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('approvals')} onClick={() => setTab('approvals')}><Inbox size={13} /> Needs your OK{approvals.length ? ` · ${approvals.length}` : ''}</button>
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('emails')} onClick={() => setTab('emails')}><Mail size={13} /> Emails</button>
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('comments')} onClick={() => setTab('comments')}><MessageCircle size={13} /> Comments</button>
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('tasks')} onClick={() => setTab('tasks')}><ListChecks size={13} /> Tasks</button>
          <button className="tab inline-flex items-center gap-1.5" style={tabStyle('reports')} onClick={() => setTab('reports')}><FileText size={13} /> Reports &amp; standups</button>
        </div>
        <button className="btn-ghost px-2.5 py-1.5 rounded-lg text-[12px] inline-flex items-center gap-1" onClick={() => { load(); loadTab(); }}><RefreshCw size={13} /> Refresh</button>
      </div>

      {tab === 'feed' && <Feed items={feed} agents={agents} filter={filter} setFilter={setFilter} onTask={setTaskOpen} />}
      {tab === 'emails' && <EmailsTab agents={agents} onGoApprove={() => setTab('approvals')} />}
      {tab === 'comments' && <CommentsTab />}
      {dept && agentOf[dept] && (
        <Department agent={agentOf[dept]} version={version} onClose={() => setDept(null)} onTask={setTaskOpen}
          onRun={async (a, j) => { await aiTeamAPI.run(a.key, j.key); toast.success(`${a.name} is on it: ${j.title}`); load(); }}
          onPause={pause} onAutopilot={autopilot} />
      )}
      {taskOpen && <TaskDetail id={taskOpen} agents={agents} onClose={() => setTaskOpen(null)} />}

      {tab === 'approvals' && (
        <div className="space-y-3">
          {approvals.length ? approvalsPaged.rows.map((t) => <Approval key={t._id} task={t} agents={agents} agent={agentOf[t.agent] || { name: t.agent, color: '#98A2B3', role: '' }} onDone={() => { load(); }} />)
            : <p className="glass-card px-4 py-10 text-center text-[13px] text-[#667085]">Nothing waiting. Emails Funmi isn't sure about (or every email, for an agent off autopilot) show up here.</p>}
          <Pager paged={approvalsPaged} label="batches" />
        </div>
      )}

      {tab === 'tasks' && (
        <div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {[['', 'All'], ['running', 'Working'], ['queued', 'Queued'], ['done', 'Done'], ['needs_approval', 'Needs your OK'], ['failed', 'Failed']].map(([k, l]) => (
            <button key={k || 'all'} onClick={() => setTaskFilter(k)} className="rounded-full px-3 py-1 text-[12px] font-medium"
              style={taskFilter === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>{l} · {k ? tasks.filter((t) => t.status === k).length : tasks.length}</button>
          ))}
        </div>
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead><tr className="text-left text-[11.5px] text-[#667085]" style={{ background: '#F9FAFB' }}>
              <th className="px-4 py-2 font-medium">Agent</th><th className="px-4 py-2 font-medium">Task</th><th className="px-4 py-2 font-medium">From</th><th className="px-4 py-2 font-medium">Status</th><th className="px-4 py-2 font-medium">When</th>
            </tr></thead>
            <tbody>
              {tasksPaged.rows.map((t) => {
                const a = agentOf[t.agent] || { name: t.agent, color: '#98A2B3' };
                const [label, tone, bg] = TASK_STATUS[t.status] || TASK_STATUS.queued;
                return (
                  <tr key={t._id} className="border-t border-[#F2F4F7] align-top cursor-pointer hover:bg-[#F9FAFB]" onClick={() => setTaskOpen(t._id)}>
                    <td className="px-4 py-2.5"><span className="inline-flex items-center gap-2"><Avatar agent={a} size={22} /><span className="font-medium text-[#101828]">{a.name}</span></span></td>
                    <td className="px-4 py-2.5 text-[#344054]"><p className="font-medium">{t.title}</p>{(t.summary || t.error) && <p className={t.error ? 'text-[#B42318]' : 'text-[#667085]'}>{t.error || t.summary}</p>}</td>
                    <td className="px-4 py-2.5 text-[#667085] capitalize">{t.source === 'admin' ? 'you' : t.source === 'agent' ? 'teammate' : t.source}</td>
                    <td className="px-4 py-2.5"><Pill tone={tone} bg={bg}>{label}</Pill></td>
                    <td className="px-4 py-2.5 text-[#667085] whitespace-nowrap">{ago(t.finishedAt || t.startedAt || t.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!shownTasks.length && <p className="px-4 py-10 text-center text-[13px] text-[#667085]">No tasks{taskFilter ? ' with this status' : ''}.</p>}
        </div>
        <Pager paged={tasksPaged} label="tasks" />
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length ? reportsPaged.rows.map((r) => <Report key={r._id} r={r} agents={agents} />)
            : <p className="glass-card px-4 py-10 text-center text-[13px] text-[#667085]">The first morning report comes at {data.schedule.morning} and the first standup at {data.schedule.standup}. Or hold one now.</p>}
          <Pager paged={reportsPaged} label="reports" />
        </div>
      )}
      </section>
    </div>
  );
}
