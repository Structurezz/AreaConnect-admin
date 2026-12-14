import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, ExternalLink, Mail, X, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { aiTeamAPI } from '../../api';
import Spinner from '../ui/Spinner';

// Admin → AI team, the detail views: every email the team has written (with
// an exact preview of what the recipient sees) and any task opened up.

const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export const EMAIL_STATUS = {
  waiting:     ['Waiting for your OK', '#B54708', '#FFFAEB'],
  sent:        ['Sent', '#067647', '#ECFDF3'],
  failed:      ['Failed', '#B42318', '#FEF3F2'],
  skipped:     ['Not sent', '#475467', '#F2F4F7'],
  turned_down: ['Turned down', '#475467', '#F2F4F7'],
};
const Pill = ({ s }) => {
  const [label, tone, bg] = EMAIL_STATUS[s] || EMAIL_STATUS.waiting;
  return <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={{ color: tone, background: bg }}>{label}</span>;
};

// ── Paging and section headings, shared by the AI team page ────────
export function usePaged(items, size) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  const p = Math.min(page, pages);
  return { rows: items.slice((p - 1) * size, p * size), page: p, pages, setPage, total: items.length, size };
}
export function Pager({ paged, label = 'items' }) {
  const { page, pages, setPage, total, size } = paged;
  if (total <= size) return total ? <p className="mt-2 text-[11.5px] text-[#98A2B3]">{total} {label}</p> : null;
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="text-[12px] text-[#667085] mr-2">{from}–{to} of {total} {label}</span>
      <button className="btn-ghost px-2 py-1 rounded-lg text-[12px] inline-flex items-center gap-0.5 disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={13} /> Prev</button>
      {nums.map((n, i) => (
        <span key={n} className="inline-flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1] > 1 && <span className="text-[#98A2B3]">…</span>}
          <button onClick={() => setPage(n)} className="min-w-[28px] h-7 px-1.5 rounded-lg text-[12px] font-medium"
            style={n === page ? { background: '#101828', color: '#fff' } : { color: '#475467', border: '1px solid #EAECF0', background: '#fff' }}>{n}</button>
        </span>
      ))}
      <button className="btn-ghost px-2 py-1 rounded-lg text-[12px] inline-flex items-center gap-0.5 disabled:opacity-40" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={13} /></button>
    </div>
  );
}
export function SectionTitle({ title, hint, right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
      <div>
        <h2 className="text-[15px] font-semibold text-[#101828]">{title}</h2>
        {hint && <p className="text-[12.5px] text-[#667085] mt-0.5">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

// A panel down the right side, the page still visible beside it.
function Sidebar({ title, subtitle, width = 760, onClose, children, footer }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0" style={{ background: 'rgba(16,24,40,.25)' }} onClick={onClose} />
      <aside className="relative h-full w-full bg-white flex flex-col shadow-2xl" style={{ maxWidth: width, borderLeft: '1px solid #EAECF0', animation: 'aiSlideIn .18s ease-out' }}>
        <style>{'@keyframes aiSlideIn{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}}'}</style>
        <div className="flex items-start gap-3 px-6 py-4" style={{ borderBottom: '1px solid #EAECF0' }}>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-[#101828] truncate">{title}</h2>
            {subtitle && <p className="text-[12px] text-[#667085] mt-0.5">{subtitle}</p>}
          </div>
          <button className="btn-ghost p-1.5 rounded-lg" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="flex-1 overflow-auto">{children}</div>
        {footer && <div className="px-6 py-3" style={{ borderTop: '1px solid #EAECF0' }}>{footer}</div>}
      </aside>
    </div>
  );
}

// ── One email, exactly as it arrives ────────────────────────────────
export function EmailPreview({ row, rows = [], onClose, onOpen, agents = [], onGoApprove }) {
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState('');
  const i = rows.findIndex((r) => r.task === row?.task && r.key === row?.key);
  useEffect(() => {
    if (!row) return;
    setMsg(null); setErr('');
    aiTeamAPI.emailPreview(row.task, row.key).then(({ data }) => setMsg(data)).catch((e) => setErr(errMsg(e)));
  }, [row]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'ArrowRight' && rows[i + 1]) onOpen(rows[i + 1]);
      if (e.key === 'ArrowLeft' && i > 0) onOpen(rows[i - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [i, rows, onOpen]);
  if (!row) return null;
  const agent = agents.find((a) => a.key === row.agent);
  return (
    <Sidebar onClose={onClose} title={msg?.subject || row.subject} subtitle={`${row.kind} email${agent ? ` · written by ${agent.name}` : ''}`}
      footer={(
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-ghost px-2.5 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-40" disabled={i <= 0} onClick={() => onOpen(rows[i - 1])}><ChevronLeft size={14} /> Previous</button>
          <span className="text-[12px] text-[#98A2B3]">{i + 1} of {rows.length}</span>
          <button className="btn-ghost px-2.5 py-1.5 rounded-lg text-[12.5px] inline-flex items-center gap-1 disabled:opacity-40" disabled={!rows[i + 1]} onClick={() => onOpen(rows[i + 1])}>Next <ChevronRight size={14} /></button>
          {row.status === 'waiting' && onGoApprove && <button className="btn-primary ml-auto px-3 py-1.5 rounded-lg text-[12.5px]" onClick={() => { onClose(); onGoApprove(); }}>Review &amp; approve this batch</button>}
        </div>
      )}>
      <div className="px-6 py-4 space-y-1.5 text-[13px]" style={{ borderBottom: '1px solid #EAECF0' }}>
        <div className="flex flex-wrap items-center gap-2"><Pill s={row.status} />{row.note && <span className="text-[12px] text-[#B42318]">{row.note}</span>}<span className="ml-auto text-[12px] text-[#667085]">Written {when(row.createdAt)}{row.decidedAt ? ` · ${row.status === 'sent' ? 'sent' : 'decided'} ${when(row.decidedAt)}${row.decidedBy ? ` by ${row.decidedBy}` : ''}` : ''}</span></div>
        <p><span className="text-[#667085] w-16 inline-block">From</span>{msg?.from || '…'}</p>
        <p><span className="text-[#667085] w-16 inline-block">To</span><b className="text-[#101828]">{row.name}</b>{row.company && row.company !== row.name ? `, ${row.company}` : ''} &lt;{row.to}&gt;</p>
        <p><span className="text-[#667085] w-16 inline-block">Reply to</span>{msg?.replyTo || 'michael@area-connector.com'}</p>
        <p><span className="text-[#667085] w-16 inline-block">Subject</span><b className="text-[#101828]">{msg?.subject || row.subject}</b></p>
      </div>
      <div style={{ background: '#F2F4F7' }}>
        {err ? <p className="p-10 text-center text-[13px] text-[#B42318]">{err}</p>
          : msg ? <iframe title="Email preview" sandbox="" srcDoc={msg.html} className="w-full block" style={{ height: 'calc(100vh - 290px)', minHeight: 420, border: 0, background: '#fff' }} />
            : <div className="flex justify-center py-24"><Spinner size={24} /></div>}
      </div>
    </Sidebar>
  );
}

// ── Emails tab ──────────────────────────────────────────────────────
export function EmailsTab({ agents, onGoApprove }) {
  const [data, setData] = useState({ items: [], counts: {}, total: 0 });
  const [status, setStatus] = useState('');
  const [agent, setAgent] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const paged = usePaged(data.items, 20);
  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await aiTeamAPI.emails({ ...(status ? { status } : {}), ...(agent ? { agent } : {}), ...(q ? { q } : {}) })).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, [status, agent, q]);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  const who = (k) => agents.find((a) => a.key === k) || { name: k, color: '#98A2B3' };
  const chip = (k, label, n) => (
    <button key={k || 'all'} onClick={() => setStatus(k)} className="rounded-full px-3 py-1 text-[12px] font-medium"
      style={status === k ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>{label}{n != null ? ` · ${n}` : ''}</button>
  );
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {chip('', 'All', data.total)}
        {Object.entries(EMAIL_STATUS).map(([k, [label]]) => (data.counts[k] ? chip(k, label, data.counts[k]) : null))}
        <select className="input-field !w-auto text-[12.5px] !py-1.5 ml-auto" value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="">Everyone</option>
          {agents.filter((a) => a.autopilotable).map((a) => <option key={a.key} value={a.key}>{a.name} · {a.role}</option>)}
        </select>
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3]" />
          <input className="input-field !pl-8 text-[12.5px] !py-1.5 w-56" placeholder="Search name, company, email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="glass-card overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead><tr className="text-left text-[11.5px] text-[#667085]" style={{ background: '#F9FAFB' }}>
            <th className="px-4 py-2 font-medium">Status</th><th className="px-4 py-2 font-medium">To</th><th className="px-4 py-2 font-medium">Subject</th><th className="px-4 py-2 font-medium">Type</th><th className="px-4 py-2 font-medium">Written</th><th className="px-4 py-2" />
          </tr></thead>
          <tbody>
            {paged.rows.map((r) => (
              <tr key={`${r.task}:${r.key}`} className="border-t border-[#F2F4F7] hover:bg-[#F9FAFB] cursor-pointer align-top" onClick={() => setOpen(r)}>
                <td className="px-4 py-2.5"><Pill s={r.status} />{r.note && <p className="text-[11px] text-[#B42318] mt-0.5 max-w-[180px] truncate" title={r.note}>{r.note}</p>}</td>
                <td className="px-4 py-2.5"><p className="font-medium text-[#101828]">{r.name}</p><p className="text-[#667085]">{r.company && r.company !== r.name ? `${r.company} · ` : ''}{r.to}</p></td>
                <td className="px-4 py-2.5 text-[#344054] max-w-[320px]"><p className="truncate">{r.subject}</p>{r.text && <p className="text-[#98A2B3] truncate">{r.text.replace(/\s+/g, ' ').slice(0, 90)}</p>}</td>
                <td className="px-4 py-2.5 whitespace-nowrap"><span className="font-medium" style={{ color: who(r.agent).color }}>{who(r.agent).name}</span> <span className="text-[#667085]">· {r.kind}</span></td>
                <td className="px-4 py-2.5 text-[#667085] whitespace-nowrap">{when(r.createdAt)}</td>
                <td className="px-4 py-2.5 text-right"><span className="inline-flex items-center gap-1 text-[#059669] font-medium whitespace-nowrap"><Mail size={12} /> Preview</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && !data.items.length && <div className="flex justify-center py-12"><Spinner size={22} /></div>}
        {!loading && !data.items.length && <p className="px-4 py-10 text-center text-[13px] text-[#667085]">No emails{status ? ' with this status' : ''} yet. Tunde's pitches and follow-ups and Ngozi's check-ins show up here.</p>}
      </div>
      <Pager paged={paged} label="emails" />
      <p className="mt-2 text-[11.5px] text-[#98A2B3]">Click any email to see it exactly as the recipient will. Use ← and → to flip through them.</p>
      {open && <EmailPreview row={open} rows={data.items} agents={agents} onOpen={setOpen} onClose={() => setOpen(null)} onGoApprove={onGoApprove} />}
    </div>
  );
}

// ── A task, opened up ───────────────────────────────────────────────
const Section = ({ title, children }) => (
  <div className="mt-4"><p className="text-[11px] font-bold uppercase tracking-wide text-[#98A2B3] mb-1.5">{title}</p>{children}</div>
);
const List = ({ items }) => <ul className="list-disc ml-4 space-y-0.5 text-[12.5px] text-[#344054]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;

function TaskBody({ t, agents }) {
  const r = t.result || {};
  const inp = t.input || {};
  const who = (k) => agents.find((a) => a.key === k)?.name || k;
  const parts = [];
  if (inp.brief) parts.push(<Section key="brief" title="What was agreed"><p className="text-[13px] text-[#101828]">{inp.brief}</p></Section>);
  if (r.report) parts.push(<Section key="report" title="What they did"><p className="text-[13px] leading-relaxed text-[#344054] whitespace-pre-wrap">{r.report}</p></Section>);
  if (r.next?.length) parts.push(<Section key="next" title="Next"><List items={r.next} /></Section>);
  if (r.briefs?.length) parts.push(<Section key="briefs" title="Demo briefs">{r.briefs.map((b) => (
    <div key={b.demo} className="rounded-lg p-3 mb-2" style={{ border: '1px solid #EAECF0' }}>
      <p className="text-[13px] font-semibold text-[#101828]">{b.name}{b.company ? ` · ${b.company}` : ''} <span className="font-normal text-[#667085]">{when(b.start)}</span></p>
      <p className="text-[12.5px] text-[#344054] mt-1">{b.who}</p>
      {b.likelyNeeds?.length > 0 && <><p className="text-[11.5px] font-semibold text-[#667085] mt-2">Likely needs</p><List items={b.likelyNeeds} /></>}
      {b.showFirst?.length > 0 && <><p className="text-[11.5px] font-semibold text-[#667085] mt-2">Show first</p><List items={b.showFirst} /></>}
      {b.questions?.length > 0 && <><p className="text-[11.5px] font-semibold text-[#667085] mt-2">Questions to ask</p><List items={b.questions} /></>}
      {b.plan && <p className="text-[12.5px] text-[#344054] mt-2"><b>Plan angle:</b> {b.plan}</p>}
    </div>))}</Section>);
  if (r.ideas?.length) parts.push(<Section key="ideas" title="Content plan">{r.ideas.map((x, i) => (
    <div key={i} className="mb-2 text-[12.5px]"><p className="font-semibold text-[#101828]">{x.title}</p><p className="text-[#667085]">{x.category} · keyword “{x.keyword}” · {x.why}</p></div>))}</Section>);
  if (r.moves?.length) parts.push(<Section key="moves" title="Moves handed out"><List items={r.moves.map((m) => `${who(m.agent)}: ${m.title}`)} /></Section>);
  if (r.url) parts.push(<Section key="url" title="Published"><a href={r.url} target="_blank" rel="noreferrer" className="text-[13px] text-[#059669] inline-flex items-center gap-1">{r.url} <ExternalLink size={12} /></a></Section>);
  if (r.added != null) parts.push(<Section key="found" title="Prospect search"><p className="text-[12.5px] text-[#344054]">{r.added} new prospects in {(r.searched || []).join(', ')}</p></Section>);
  if (r.metrics) {
    const m = r.metrics;
    parts.push(<Section key="metrics" title="Numbers at the time"><List items={[
      `Goal: ${m.goal?.payingLagos ?? '–'} of ${m.goal?.target ?? 25} paying Lagos estates`,
      `${m.site.views24} page views in 24 h · ${m.site.visitors7} visitors this week (${m.site.visitorsChange >= 0 ? '+' : ''}${m.site.visitorsChange}%)`,
      `Sources: ${m.site.channels.map((c) => `${c.key} ${c.n}`).join(', ')}`,
      `${m.signups.estates7} sign-ups this week · ${m.signups.active} paying · ${m.demos.upcoming} demos ahead`,
      `${m.sales.total} prospects · ${m.sales.contacted24} emailed in 24 h`,
      `${m.social.posted24} posts in 24 h · ${m.content.articles7} articles this week`,
    ]} /></Section>);
  }
  if (inp.prospects?.length) parts.push(<Section key="pros" title={`Prospects in this batch (${inp.prospects.length})`}><List items={inp.prospects.map((p) => `${p.name}, ${p.company}${p.city ? `, ${p.city}` : ''} · ${p.email}`)} /></Section>);
  if (inp.emails?.length) parts.push(<Section key="em" title={`Emails in this batch (${inp.emails.length})`}>{inp.emails.map((e, i) => (
    <div key={i} className="rounded-lg p-3 mb-2 text-[12.5px]" style={{ border: '1px solid #EAECF0' }}>
      <p className="font-semibold text-[#101828]">{e.subject}</p><p className="text-[#667085]">To {e.name || e.site} &lt;{e.email}&gt;</p>
      <p className="whitespace-pre-wrap text-[#344054] mt-1.5">{e.text}</p>
    </div>))}</Section>);
  const known = ['report', 'next', 'brief', 'briefs', 'ideas', 'moves', 'url', 'added', 'searched', 'metrics', 'sent', 'failed', 'skipped', 'sentAt', 'article', 'post'];
  const extra = Object.fromEntries(Object.entries(r).filter(([k]) => !known.includes(k)));
  const extraIn = Object.fromEntries(Object.entries(inp).filter(([k]) => !['prospects', 'emails', 'brief'].includes(k)));
  if (Object.keys(extraIn).length) parts.push(<Section key="in" title="Instructions given"><pre className="text-[11.5px] bg-[#F9FAFB] rounded-lg p-3 overflow-auto">{JSON.stringify(extraIn, null, 2)}</pre></Section>);
  if (Object.keys(extra).length) parts.push(<Section key="ex" title="Other details"><pre className="text-[11.5px] bg-[#F9FAFB] rounded-lg p-3 overflow-auto">{JSON.stringify(extra, null, 2)}</pre></Section>);
  if (r.sent || r.failed?.length) parts.push(<Section key="res" title="Delivery"><p className="text-[12.5px] text-[#344054]">{r.sent?.length || 0} sent{r.failed?.length ? `, ${r.failed.length} failed` : ''}{r.skipped?.length ? `, ${r.skipped.length} not sent` : ''}{r.sentAt ? ` · ${when(r.sentAt)}` : ''}</p>{r.failed?.length > 0 && <List items={r.failed.map((f) => `${f.id}: ${f.error}`)} />}</Section>);
  return parts;
}

export function TaskDetail({ id, agents, onClose }) {
  const [d, setD] = useState(null);
  useEffect(() => { aiTeamAPI.task(id).then(({ data }) => setD(data)).catch((e) => toast.error(errMsg(e))); }, [id]);
  const t = d?.task;
  const a = t && agents.find((x) => x.key === t.agent);
  return (
    <Sidebar onClose={onClose} width={620} title={t ? t.title : 'Task'} subtitle={a ? `${a.name} · ${a.role}` : ''}>
      {!t ? <div className="flex justify-center py-16"><Spinner size={22} /></div> : (
        <div className="px-6 py-5">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[#475467]">
            <span><b style={{ color: a?.color }}>{a?.name || t.agent}</b> · {a?.role}</span>
            <span>Status: <b className="text-[#101828]">{t.status.replace('_', ' ')}</b></span>
            <span>From: {t.source === 'admin' ? 'you' : t.source === 'agent' ? 'a teammate' : t.source}</span>
            <span>Started {when(t.startedAt || t.createdAt)}</span>
            {t.finishedAt && <span>Finished {when(t.finishedAt)}</span>}
          </div>
          {t.summary && <p className="mt-3 text-[13.5px] text-[#101828]">{t.summary}</p>}
          {t.error && <p className="mt-3 text-[13px] text-[#B42318]">{t.error}</p>}
          <TaskBody t={t} agents={agents} />
          {d.feed?.length > 0 && <Section title="What happened">{d.feed.map((f) => <p key={f._id} className="text-[12.5px] text-[#344054]"><span className="text-[#98A2B3] mr-2">{when(f.at)}</span>{f.text}</p>)}</Section>}
        </div>
      )}
    </Sidebar>
  );
}

// ── A department, opened from the pipeline ──────────────────────────
const SUB_HINT = {
  prospects: 'e.g. facility management companies in Lekki and Ajah',
  'demo-prep': 'e.g. brief every demo booked from Ikoyi',
  'seo-plan': 'e.g. service charge defaulters and how estates handle them',
  'social-post': 'e.g. estate Reels, or tips for residents',
  health: 'e.g. check on trial estates in their first week',
  pulse: 'e.g. watch traffic from Instagram',
};
const since = (d) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(d)) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};

export function Department({ agent: a, onClose, onTask, onRun, onPause, onAutopilot, version }) {
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [, tick] = useState(0);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => aiTeamAPI.department(a.key).then(({ data }) => setD(data)).catch((e) => toast.error(errMsg(e))), [a.key]);
  useEffect(() => { load(); }, [load, version]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const [show, setShow] = useState('open');
  const OPEN = ['queued', 'running', 'needs_approval', 'approved'];
  const logged = d?.logged || [];
  const open = logged.filter((t) => OPEN.includes(t.status));
  const finished = logged.filter((t) => !OPEN.includes(t.status));
  const loggedPaged = usePaged(show === 'open' ? open : finished, 8);
  const feedPaged = usePaged(d?.feed || [], 10);
  const tasksPaged = usePaged(d?.tasks || [], 8);
  const act = async (key, fn, ok) => {
    setBusy(key);
    try { await fn(); if (ok) toast.success(ok); await load(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(''); }
  };
  const subs = a.subs || [];
  const LABEL = { queued: 'To do', running: 'Working on it', needs_approval: 'Needs your OK', approved: 'Approved', done: 'Done', failed: 'Failed', rejected: 'Turned down', skipped: 'Cancelled' };
  const from = (t) => (t.call ? `From your meeting${t.call.topic ? `: ${t.call.topic}` : t.call.headline ? `: ${t.call.headline}` : ''}` : t.source === 'admin' ? 'You asked' : t.source === 'standup' ? 'From the standup' : 'Asked by a teammate');
  const STATUS = { queued: '#475467', running: '#175CD3', done: '#067647', failed: '#B42318', needs_approval: '#B54708', approved: '#067647', rejected: '#475467', skipped: '#475467' };
  return (
    <Sidebar onClose={onClose} width={680} title={`${a.name} · ${a.role}`} subtitle={a.mission}>
      <div className="px-6 py-5 space-y-6">
        {/* Now */}
        <div className="rounded-xl p-4" style={{ background: a.state === 'working' ? '#EFF8FF' : '#F9FAFB', border: `1px solid ${a.state === 'working' ? '#B2DDFF' : '#F2F4F7'}` }}>
          {a.state === 'working' ? (
            <><p className="text-[11.5px] font-bold uppercase tracking-wide text-[#175CD3]">Working now · {since(a.current.since)}</p><p className="text-[14px] text-[#101828] mt-0.5">{a.current.title}</p></>
          ) : a.state === 'paused' ? <p className="text-[13px] text-[#B54708] font-medium">Paused. Nothing runs until you resume.</p>
            : <><p className="text-[11.5px] font-bold uppercase tracking-wide text-[#067647]">On duty</p><p className="text-[13px] text-[#344054] mt-0.5">{a.last ? `Last: ${a.last.text}` : 'Waiting for the first job.'}</p></>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="btn-primary text-[11.5px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1" onClick={() => navigate(`/team/call?with=${a.key}`)}><Phone size={11} /> Call {a.name}</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px]">
            <button className="text-[#475467] font-medium" onClick={() => onPause(a)}>{a.state === 'paused' ? 'Resume' : 'Pause'} {a.name}</button>
            {a.autopilotable && <label className="inline-flex items-center gap-1.5 text-[#475467] cursor-pointer"><input type="checkbox" className="accent-[#059669]" checked={a.autopilot} onChange={() => onAutopilot(a)} /> Autopilot (send emails without asking)</label>}
          </div>
        </div>

        {/* Logged tasks */}
        <div>
          <SectionTitle title="Tasks" hint={`Everything agreed with ${a.name}: in your meetings, by you, or asked by a teammate.`}
            right={d && (
              <div className="tabs">
                {[['open', `Open · ${open.length}`], ['done', `Finished · ${finished.length}`]].map(([k, l]) => (
                  <button key={k} className="tab text-[12px]" style={show === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined} onClick={() => setShow(k)}>{l}</button>
                ))}
              </div>
            )} />
          {!d ? <div className="flex justify-center py-6"><Spinner size={18} /></div> : (
            <>
              {show === 'open' && !open.length && finished.length > 0 && (
                <p className="mb-2 rounded-xl px-3 py-2.5 text-[12.5px] font-medium text-[#067647]" style={{ background: '#ECFDF3', border: '1px solid #ABEFC6' }}>✓ All done. {a.name} has finished everything agreed.</p>
              )}
              <div className="space-y-2">
                {loggedPaged.rows.map((t) => (
                  <button key={t._id} className="w-full text-left rounded-xl p-3 hover:bg-[#F9FAFB]" style={{ border: '1px solid #EAECF0', borderLeft: `3px solid ${STATUS[t.status] || '#98A2B3'}` }} onClick={() => onTask(t._id)}>
                    <div className="flex items-start gap-2">
                      <span className="text-[13px] font-semibold text-[#101828] flex-1 min-w-0">{t.title}</span>
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap" style={{ color: STATUS[t.status], background: `${STATUS[t.status]}14` }}>
                        {t.status === 'running' && <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: STATUS.running }} />}{LABEL[t.status] || t.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#98A2B3]">{from(t)} · {when(t.createdAt)}{t.finishedAt ? ` · finished ${when(t.finishedAt)}` : ''}</p>
                    {(t.summary || t.error) && <p className={`mt-1 text-[12.5px] line-clamp-2 ${t.error ? 'text-[#B42318]' : 'text-[#475467]'}`}>{t.error || t.summary}</p>}
                  </button>
                ))}
                {!loggedPaged.rows.length && <p className="px-3 py-6 text-center text-[12.5px] text-[#667085] rounded-xl" style={{ border: '1px dashed #D0D5DD' }}>{show === 'open' ? `Nothing open. Agree a task with ${a.name} on a call and it shows up here.` : 'Nothing finished in the last 30 days.'}</p>}
              </div>
              <Pager paged={loggedPaged} label="tasks" />
            </>
          )}
        </div>

        <details className="group rounded-xl" style={{ border: '1px solid #EAECF0' }}>
          <summary className="cursor-pointer select-none px-4 py-3 text-[13px] font-semibold text-[#344054] flex items-center justify-between">
            Routine work, schedule and sub-agents <ChevronRight size={15} className="text-[#98A2B3] transition-transform group-open:rotate-90" />
          </summary>
          <div className="px-4 pb-4 space-y-6">
        <div>
          <SectionTitle title="Run a job now" />
          <div className="flex flex-wrap gap-2">
            {a.jobs.map((j) => (
              <button key={j.key} className="btn-outline text-[11.5px] px-2.5 py-1 rounded-lg disabled:opacity-50" disabled={!!busy} onClick={() => act(`run:${j.key}`, () => onRun(a, j))}>
                {busy === `run:${j.key}` ? <Spinner size={11} /> : '▶'} {j.title}
              </button>
            ))}
          </div>
        </div>

        {/* Schedule */}
        <div>
          <SectionTitle title="Schedule" hint="Lagos time." />
          <div className="rounded-xl divide-y divide-[#F2F4F7]" style={{ border: '1px solid #EAECF0' }}>
            {a.jobs.filter((j) => j.at || j.every).map((j) => (
              <div key={j.key} className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px]">
                <span className="text-[#344054]">{j.title}</span>
                <span className="text-[#667085] whitespace-nowrap">{j.at ? `Daily ${j.at.join(', ')}` : `Every ${j.every >= 60 ? `${j.every / 60} h` : `${j.every} min`}`}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sub-agents */}
        <div>
          <SectionTitle title={`Sub-agents · ${subs.length} of ${a.maxSubs}`} hint={`Specialists working under ${a.name}, each running one job with its own focus and schedule. ${a.name} can hire them at the standup, or you can add one.`}
            right={a.subJobs?.length > 0 && subs.length < a.maxSubs && !form && <button className="btn-primary text-[12px] px-2.5 py-1.5 rounded-lg" onClick={() => setForm({ name: '', job: a.subJobs[0].key, focus: '', everyHours: 6 })}>+ Add sub-agent</button>} />
          {form && (
            <div className="rounded-xl p-3 mb-3 space-y-2" style={{ border: `1px solid ${a.color}55`, background: `${a.color}08` }}>
              <div className="grid gap-2 sm:grid-cols-2">
                <input className="input-field text-[12.5px]" placeholder="Name, e.g. Lekki scout" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <select className="input-field text-[12.5px]" value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })}>
                  {a.subJobs.map((j) => <option key={j.key} value={j.key}>{j.title}</option>)}
                </select>
              </div>
              <input className="input-field text-[12.5px]" placeholder={`Focus: ${SUB_HINT[form.job] || 'what to concentrate on'}`} value={form.focus} onChange={(e) => setForm({ ...form, focus: e.target.value })} />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-[#475467]">Runs every</span>
                <select className="input-field !w-auto text-[12.5px]" value={form.everyHours} onChange={(e) => setForm({ ...form, everyHours: Number(e.target.value) })}>
                  {[3, 6, 8, 12, 24, 48, 168].map((h) => <option key={h} value={h}>{h === 168 ? 'week' : h === 24 ? 'day' : h === 48 ? '2 days' : `${h} hours`}</option>)}
                </select>
                <button className="btn-ghost ml-auto text-[12px] px-2.5 py-1.5 rounded-lg" onClick={() => setForm(null)}>Cancel</button>
                <button className="btn-primary text-[12px] px-2.5 py-1.5 rounded-lg disabled:opacity-50" disabled={busy === 'add' || !form.name.trim()} onClick={() => act('add', async () => { await aiTeamAPI.subCreate({ parent: a.key, ...form }); setForm(null); }, `${form.name} joined ${a.name}'s team`)}>
                  {busy === 'add' ? <Spinner size={12} /> : 'Add to team'}
                </button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {subs.length ? subs.map((s) => (
              <div key={s._id} className="rounded-xl p-3" style={{ border: '1px solid #EAECF0', borderLeft: `3px solid ${s.state === 'paused' ? '#D0D5DD' : a.color}` }}>
                <div className="flex items-start gap-2.5">
                  <span className="w-7 h-7 rounded-full text-[12px] font-bold text-white flex items-center justify-center flex-shrink-0" style={{ background: s.state === 'paused' ? '#D0D5DD' : a.color }}>{s.name[0]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#101828]">{s.name} <span className="font-normal text-[#667085]">· {(a.subJobs.find((j) => j.key === s.job) || {}).title || s.job}</span></p>
                    <p className="text-[12px] text-[#475467]">{s.focus || s.role}</p>
                    <p className="text-[11.5px] text-[#98A2B3] mt-0.5">
                      {s.state === 'working' ? <span className="text-[#175CD3] font-semibold">Working · {since(s.current.since)}</span> : s.state === 'paused' ? 'Paused' : `Next run ${when(s.nextAt)}`}
                      {' · '}every {s.everyHours} h · {s.stats?.runs || 0} runs · hired by {s.hiredBy === 'you' ? 'you' : a.name}
                    </p>
                    {s.stats?.lastSummary && <p className="text-[12px] text-[#344054] mt-1">Last: {s.stats.lastSummary}</p>}
                    {s.stats?.lastError && <p className="text-[12px] text-[#B42318] mt-1">{s.stats.lastError}</p>}
                    {s.why && <p className="text-[11.5px] text-[#667085] mt-1 italic">Why: {s.why}</p>}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[12px] font-medium">
                  <button className="text-[#059669] disabled:opacity-50" disabled={!!busy || s.state === 'working'} onClick={() => act(`run-sub:${s._id}`, () => aiTeamAPI.subRun(s._id), `${s.name} is on it`)}>Run now</button>
                  <button className="text-[#475467]" onClick={() => act(`pause-sub:${s._id}`, () => aiTeamAPI.subUpdate(s._id, { status: s.status === 'paused' ? 'active' : 'paused' }))}>{s.status === 'paused' ? 'Resume' : 'Pause'}</button>
                  <button className="text-[#B42318]" onClick={() => window.confirm(`Remove ${s.name} from ${a.name}'s team?`) && act(`del-sub:${s._id}`, () => aiTeamAPI.subDelete(s._id), `${s.name} removed`)}>Remove</button>
                </div>
              </div>
            )) : <p className="text-[12.5px] text-[#667085] rounded-xl px-3 py-4 text-center" style={{ border: '1px dashed #D0D5DD' }}>{a.subJobs?.length ? `No sub-agents yet. ${a.name} can hire one at the standup, or add one above.` : `${a.name}'s jobs don't take sub-agents.`}</p>}
          </div>
        </div>

        {/* Recent work */}
        <div>
          <SectionTitle title="Routine work" hint="Scheduled jobs. Click one for everything it did." />
          {!d ? <div className="flex justify-center py-6"><Spinner size={18} /></div> : (
            <>
              <div className="rounded-xl divide-y divide-[#F2F4F7]" style={{ border: '1px solid #EAECF0' }}>
                {tasksPaged.rows.map((t) => (
                  <button key={t._id} className="w-full text-left px-3 py-2 hover:bg-[#F9FAFB] text-[12.5px]" onClick={() => onTask(t._id)}>
                    <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: STATUS[t.status] }} /><span className="font-medium text-[#101828] truncate">{t.subName ? `${t.subName}: ` : ''}{t.title}</span><span className="ml-auto text-[11px] text-[#98A2B3] whitespace-nowrap">{when(t.finishedAt || t.startedAt || t.createdAt)}</span></div>
                    {(t.summary || t.error) && <p className={`ml-3.5 truncate ${t.error ? 'text-[#B42318]' : 'text-[#667085]'}`}>{t.error || t.summary}</p>}
                  </button>
                ))}
                {!d.tasks.length && <p className="px-3 py-4 text-center text-[12.5px] text-[#667085]">No routine work yet.</p>}
              </div>
              <Pager paged={tasksPaged} label="tasks" />
            </>
          )}
        </div>

        {/* Feed */}
        <div>
          <SectionTitle title="What they said" />
          {d && (
            <>
              <div className="space-y-2">
                {feedPaged.rows.map((f) => (
                  <div key={f._id} className="text-[12.5px]"><span className="text-[11px] text-[#98A2B3] mr-2 whitespace-nowrap">{when(f.at)}</span><span className="text-[#344054]">{f.text}</span></div>
                ))}
              </div>
              <Pager paged={feedPaged} label="updates" />
            </>
          )}
        </div>
          </div>
        </details>
      </div>
    </Sidebar>
  );
}
