import { useEffect, useState } from 'react';
import { Globe, CalendarCheck, Crown, ShieldCheck } from 'lucide-react';

// Admin → AI team: the company as a live pipeline of offices. Content and
// Social bring people to the website, Sales turns the market into demos and
// sign-ups, Customers keeps them; Growth HQ watches it all. Dots flow along
// every connector; when an agent finishes something a packet shoots down
// its line, and a working office glows with a live timer. Funmi's quality
// desk sits under the line: everything passes her before it goes out.
// Click an office to open its department.

export const useNow = (ms = 1000) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
};
export const elapsed = (since, now) => {
  const s = Math.max(0, Math.floor((now - new Date(since)) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};
const ago = (d, now) => {
  const s = Math.max(0, (now - new Date(d)) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`;
};

const CSS = `
@keyframes aiFlowX { from { background-position: 0 0 } to { background-position: 28px 0 } }
@keyframes aiFlowY { from { background-position: 0 0 } to { background-position: 0 28px } }
@keyframes aiPacketX { from { left: 0; opacity: 1 } to { left: calc(100% - 10px); opacity: .2 } }
@keyframes aiPacketY { from { top: 0; opacity: 1 } to { top: calc(100% - 10px); opacity: .2 } }
@keyframes aiGlow { 0%,100% { box-shadow: 0 0 0 0 var(--g) } 50% { box-shadow: 0 0 0 6px transparent } }
@keyframes aiBlink { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.ai-edge-x { height: 4px; border-radius: 4px; background-image: radial-gradient(circle, var(--c) 1.6px, transparent 2px); background-size: 14px 4px; animation: aiFlowX var(--s) linear infinite; }
.ai-edge-y { width: 4px; border-radius: 4px; background-image: radial-gradient(circle, var(--c) 1.6px, transparent 2px); background-size: 4px 14px; animation: aiFlowY var(--s) linear infinite; }
.ai-packet-x { position: absolute; top: -3px; width: 10px; height: 10px; border-radius: 50%; animation: aiPacketX 1.3s ease-in forwards; }
.ai-packet-y { position: absolute; left: -3px; width: 10px; height: 10px; border-radius: 50%; animation: aiPacketY 1.3s ease-in forwards; }
.ai-working { animation: aiGlow 1.8s ease-in-out infinite; }
.ai-blink { animation: aiBlink 1.2s ease-in-out infinite; }
`;

function Avatar({ a, size = 34 }) {
  return <span className="rounded-full flex items-center justify-center text-white font-bold flex-shrink-0" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${a.color}, ${a.color}bb)` }}>{a.name[0]}</span>;
}

// A connector: dots flow source → target, faster while the source works;
// a packet shoots along it whenever `burst` changes.
function Edge({ color = '#98A2B3', active, burst, label, vertical = false }) {
  // The label hangs off the line (absolute) so the line itself stays dead centre.
  return (
    <div className={`relative flex items-center justify-center ${vertical ? 'py-1' : 'px-1 self-stretch'} min-w-0`} style={vertical ? { minHeight: 44 } : { minWidth: 56, flex: '1 1 0' }}>
      <div className={`relative ${vertical ? 'h-10' : 'w-full'}`}>
        <div className={vertical ? 'ai-edge-y h-full' : 'ai-edge-x w-full'} style={{ '--c': color, '--s': active ? '0.5s' : '1.6s', opacity: active ? 1 : 0.55 }} />
        {burst ? <span key={burst} className={vertical ? 'ai-packet-y' : 'ai-packet-x'} style={{ background: color, boxShadow: `0 0 10px ${color}` }} /> : null}
        {label && <span className={`absolute text-[10.5px] text-[#667085] leading-tight ${vertical ? 'left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap' : 'left-0 right-0 top-full mt-1.5 text-center'}`}>{label}</span>}
      </div>
    </div>
  );
}

function Office({ a, now, pulse, onOpen }) {
  const working = a.state === 'working';
  const subsWorking = (a.subs || []).filter((s) => s.state === 'working').length;
  const fresh = pulse && now - pulse < 4000;
  return (
    <button onClick={() => onOpen(a.key)} className={`text-left glass-card p-3.5 w-full transition-transform hover:-translate-y-0.5 ${working ? 'ai-working' : ''}`}
      style={{ borderTop: `3px solid ${a.color}`, '--g': `${a.color}55`, outline: fresh ? `2px solid ${a.color}` : 'none', outlineOffset: 2 }}>
      <div className="flex items-center gap-2.5">
        <Avatar a={a} />
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: a.color }}>{a.dept}</p>
          <p className="text-[13px] font-semibold text-[#101828] truncate">{a.name} <span className="font-normal text-[#667085]">· {a.role}</span></p>
        </div>
        {a.state === 'paused' ? <span className="text-[10.5px] font-semibold text-[#B54708]">Paused</span>
          : working ? <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#175CD3]"><span className="w-1.5 h-1.5 rounded-full bg-[#2E90FA] ai-blink" />LIVE</span>
            : <span className="w-2 h-2 rounded-full bg-[#12B76A]" title="On duty" />}
      </div>
      <div className="mt-2.5 rounded-lg px-2.5 py-2 text-[11.5px] h-[58px] overflow-hidden" style={{ background: working ? '#EFF8FF' : '#F9FAFB' }}>
        {working ? (
          <><p className="font-semibold text-[#175CD3]">Working · {elapsed(a.current.since, now)}</p><p className="text-[#101828] line-clamp-2">{a.current.title}</p></>
        ) : a.last ? (
          <><p className="text-[#98A2B3]">Last · {ago(a.last.at, now)}</p><p className="text-[#344054] line-clamp-2">{a.last.text}</p></>
        ) : <p className="text-[#98A2B3]">Waiting for the first job</p>}
      </div>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-[#667085]">
        <span><b className="text-[#101828]">{a.today.done}</b> done today</span>
        {!!a.today.queued && <span><b className="text-[#101828]">{a.today.queued}</b> queued</span>}
        {(a.subs || []).length > 0 && (
          <span className="ml-auto inline-flex items-center gap-1" title={`${a.subs.length} sub-agent${a.subs.length === 1 ? '' : 's'}${subsWorking ? `, ${subsWorking} working` : ''}`}>
            {a.subs.map((s) => <span key={s._id} className={`w-4 h-4 rounded-full text-[8.5px] font-bold text-white flex items-center justify-center ${s.state === 'working' ? 'ai-blink' : ''}`} style={{ background: s.state === 'paused' ? '#D0D5DD' : a.color, opacity: s.state === 'paused' ? 1 : 0.8 }}>{s.name[0]}</span>)}
          </span>
        )}
      </div>
    </button>
  );
}

function Stage({ icon: Icon, title, lines, color = '#475467' }) {
  return (
    <div className="glass-card p-3.5 w-full" style={{ borderTop: `3px solid ${color}`, background: '#FCFCFD' }}>
      <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${color}14`, color }}><Icon size={16} /></span><p className="text-[12.5px] font-semibold text-[#101828]">{title}</p></div>
      <div className="mt-2.5 space-y-1">
        {lines.map(([v, l]) => <p key={l} className="text-[11.5px] text-[#667085]"><b className="text-[15px] text-[#101828] mr-1">{v}</b>{l}</p>)}
      </div>
    </div>
  );
}

// Under the line: Funmi checks the work of every office above.
function QualityDesk({ a, now, pulse, onOpen }) {
  const working = a.state === 'working';
  return (
    <>
      <div className="flex justify-center"><div className="w-px h-4" style={{ background: '#D0D5DD' }} /></div>
      <button onClick={() => onOpen(a.key)} className={`w-full text-left glass-card px-4 py-3 flex flex-col md:flex-row md:items-center gap-3 ${working ? 'ai-working' : ''}`}
        style={{ borderTop: `3px solid ${a.color}`, '--g': `${a.color}55`, outline: pulse && now - pulse < 4000 ? `2px solid ${a.color}` : 'none', outlineOffset: 2 }}>
        <div className="flex items-center gap-2.5 md:w-[30%]">
          <Avatar a={a} size={38} />
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: a.color }}><ShieldCheck size={10} className="inline -mt-0.5 mr-0.5" />Quality desk · checks every office</p>
            <p className="text-[13px] font-semibold text-[#101828]">{a.name} <span className="font-normal text-[#667085]">· {a.role}</span></p>
          </div>
        </div>
        <div className="flex-1 min-w-0 text-[11.5px]">
          {working
            ? <p className="text-[#175CD3] truncate"><span className="font-semibold">Checking · {elapsed(a.current.since, now)}</span> · {a.current.title}</p>
            : <p className="text-[#344054] truncate"><span className="text-[#98A2B3]">Last · </span>{a.last?.text || 'Waiting for the first check'}</p>}
        </div>
        <div className="md:w-[30%] flex items-center md:justify-end gap-3 text-[11px] text-[#667085]">
          <span><b className="text-[#101828]">{a.today.done}</b> checks today</span>
          <span>Reads every email before it's sent</span>
        </div>
      </button>
    </>
  );
}

const DEPT = { bayo: 'Growth HQ', chidi: 'Marketing', kemi: 'Content', ada: 'Social', tunde: 'Sales', sade: 'Sales · leads', ngozi: 'Customers', funmi: 'Quality desk' };

export default function Pipeline({ agents, metrics: m, pulses = {}, onOpen }) {
  const now = useNow(1000);
  const A = Object.fromEntries(agents.map((a) => [a.key, { ...a, dept: DEPT[a.key] }]));
  if (!A.bayo || !m) return null;
  const act = (k) => A[k]?.state === 'working' || (A[k]?.subs || []).some((s) => s.state === 'working');
  const burst = (k) => pulses[k] || 0;
  const goal = m.goal || { payingLagos: 0, target: 25, daysLeft: 0 };
  const row = (vertical) => (
    <>
      <div className={vertical ? 'space-y-2' : 'flex flex-col gap-3'} style={vertical ? undefined : { flex: '0 0 22%' }}>
        {A.chidi && <Office a={A.chidi} now={now} pulse={pulses.chidi} onOpen={onOpen} />}
        <Office a={A.kemi} now={now} pulse={pulses.kemi} onOpen={onOpen} />
        <Office a={A.ada} now={now} pulse={pulses.ada} onOpen={onOpen} />
      </div>
      <Edge vertical={vertical} color={A.kemi.color} active={act('kemi') || act('ada')} burst={Math.max(burst('kemi'), burst('ada'))} label={`${m.content.articles7} articles · ${m.social.posted7} posts / 7 d`} />
      <div style={vertical ? undefined : { flex: '0 0 14%' }}>
        <Stage icon={Globe} title="Website" color="#0ea5e9" lines={[[m.site.visitors7, 'visitors this week'], [m.site.views24, 'page views today'], [`${m.site.visitorsChange >= 0 ? '+' : ''}${m.site.visitorsChange}%`, 'vs last week']]} />
      </div>
      <Edge vertical={vertical} color={A.tunde.color} active={act('tunde')} burst={burst('tunde')} label={`${m.sales.newProspects24} found · ${m.sales.contacted24} emailed / 24 h`} />
      <div style={vertical ? undefined : { flex: '0 0 22%' }}>
        {A.sade && <div className="mb-2"><Office a={A.sade} now={now} pulse={pulses.sade} onOpen={onOpen} /></div>}
        <Office a={A.tunde} now={now} pulse={pulses.tunde} onOpen={onOpen} />
      </div>
      <Edge vertical={vertical} color="#f59e0b" active={act('tunde')} label={`${m.sales.total} in pipeline`} />
      <div style={vertical ? undefined : { flex: '0 0 14%' }}>
        <Stage icon={CalendarCheck} title="Demos & sign-ups" color="#8b5cf6" lines={[[m.demos.upcoming, 'demos ahead'], [m.signups.estates7, 'sign-ups this week'], [m.signups.trials, 'on trial']]} />
      </div>
      <Edge vertical={vertical} color={A.ngozi.color} active={act('ngozi')} burst={burst('ngozi')} label={`${m.signups.active} paying`} />
      <div style={vertical ? undefined : { flex: '0 0 22%' }}>
        <Office a={A.ngozi} now={now} pulse={pulses.ngozi} onOpen={onOpen} />
      </div>
    </>
  );
  return (
    <div>
      <style>{CSS}</style>
      {/* Growth HQ oversees the whole line */}
      <button onClick={() => onOpen('bayo')} className={`w-full text-left glass-card px-4 py-3 flex flex-col md:flex-row md:items-center gap-3 ${A.bayo.state === 'working' ? 'ai-working' : ''}`}
        style={{ borderTop: `3px solid ${A.bayo.color}`, '--g': `${A.bayo.color}55`, outline: pulses.bayo && now - pulses.bayo < 4000 ? `2px solid ${A.bayo.color}` : 'none', outlineOffset: 2 }}>
        <div className="flex items-center gap-2.5 md:w-[30%]">
          <Avatar a={A.bayo} size={38} />
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: A.bayo.color }}><Crown size={10} className="inline -mt-0.5 mr-0.5" />Growth HQ · chairs the standup</p>
            <p className="text-[13px] font-semibold text-[#101828]">{A.bayo.name} <span className="font-normal text-[#667085]">· {A.bayo.role}</span></p>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11.5px] text-[#475467] mb-1"><span>Goal: 25 paying Lagos estates by 13 Mar 2027</span><span><b className="text-[#101828]">{goal.payingLagos}</b> / {goal.target} · {goal.daysLeft} days left</span></div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: '#ECFDF3' }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, (goal.payingLagos / goal.target) * 100)}%`, background: 'linear-gradient(90deg,#10B981,#059669)' }} /></div>
        </div>
        <div className="md:w-[30%] text-[11.5px] min-w-0">
          {A.bayo.state === 'working'
            ? <p className="text-[#175CD3] truncate"><span className="font-semibold">Working · {elapsed(A.bayo.current.since, now)}</span> · {A.bayo.current.title}</p>
            : <p className="text-[#344054] truncate"><span className="text-[#98A2B3]">Last · </span>{A.bayo.last?.text || 'Waiting for the first check'}</p>}
        </div>
      </button>
      <div className="flex justify-center"><div className="w-px h-4" style={{ background: '#D0D5DD' }} /></div>
      {/* The line itself: across on wide screens, down on phones */}
      <div className="hidden lg:flex items-center">{row(false)}</div>
      <div className="lg:hidden">{row(true)}</div>
      {A.funmi && <QualityDesk a={A.funmi} now={now} pulse={pulses.funmi} onOpen={onOpen} />}
    </div>
  );
}
