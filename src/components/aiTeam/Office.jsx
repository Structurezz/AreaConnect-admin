import { useCallback, useEffect, useRef, useState } from 'react';
import { Globe, CalendarCheck, Crown, ShieldCheck, Radio, Megaphone } from 'lucide-react';
import Pipeline, { useNow, elapsed } from './Pipeline';

// Admin → AI team → Live operations: the company as an office floor seen
// from above. Each agent sits at a desk (typing at a glowing screen while
// working, with a speech bubble saying what they're on); work flows along
// pipes from Content and Social to the website, on to Sales, through
// Funmi's quality gate to demos and sign-ups, and on to Customers. Bayo's
// glass office oversees the floor; Funmi's desk reviews every room. A
// packet shoots down an agent's pipe the moment they finish something.
// Drawn on a fixed 1200×470 floor and scaled to fit; phones get the
// vertical pipeline instead.

const W = 1200, H = 470;
const BOX = {
  bayo:  { x: 440, y: 12,  w: 320, h: 96 },
  chidi: { x: 20,  y: 12,  w: 380, h: 96 },
  kemi:  { x: 20,  y: 120, w: 210, h: 150 },
  ada:   { x: 20,  y: 300, w: 210, h: 150 },
  web:   { x: 290, y: 220, w: 140, h: 130 },
  sade:  { x: 495, y: 124, w: 215, h: 76 },
  tunde: { x: 495, y: 210, w: 215, h: 150 },
  demos: { x: 790, y: 220, w: 140, h: 130 },
  ngozi: { x: 970, y: 210, w: 210, h: 150 },
  funmi: { x: 440, y: 375, w: 320, h: 86 },
};
const GATE = { x: 750, y: 285 };
// Work pipes (solid, with flowing dots) and who sends a packet down each.
const PIPES = [
  { id: 'kemi',  d: 'M230 195 C 265 195, 255 275, 290 275', color: 'kemi' },
  { id: 'ada',   d: 'M230 375 C 265 375, 255 295, 290 295', color: 'ada' },
  { id: 'web',   d: 'M430 285 L495 285', color: '#0ea5e9', from: 'tunde' },
  { id: 'tunde', d: 'M710 285 L790 285', color: 'tunde' },
  { id: 'ngozi', d: 'M930 285 L970 285', color: 'ngozi' },
];
// Bayo oversees every room; Funmi reviews the ones that send things out.
const OVERSIGHT = ['M600 108 C 600 118, 125 110, 125 120', 'M600 108 C 600 170, 360 170, 360 220', 'M600 108 L602 210', 'M600 108 C 600 170, 860 170, 860 220', 'M600 108 C 600 160, 1075 160, 1075 210'];
// Chidi (marketing) supervises Ada's social desk and lines it up with Kemi's.
const SUPERVISE = ['M60 108 C 40 200, 40 290, 60 300', 'M210 108 L210 120'];
const REVIEW = ['M602 360 L600 375', 'M1075 360 C 1075 400, 860 418, 760 418', 'M230 420 C 330 420, 360 418, 440 418', 'M125 270 C 125 290, 250 290, 262 340 S 380 405, 440 405'];

const CSS = `
@keyframes ofFlow { from { offset-distance: 0% } to { offset-distance: 100% } }
@keyframes ofPacket { 0% { offset-distance: 0%; opacity: 1; transform: scale(1.4) } 85% { opacity: 1 } 100% { offset-distance: 100%; opacity: 0; transform: scale(.6) } }
@keyframes ofDash { to { stroke-dashoffset: -24 } }
@keyframes ofBob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2px) } }
@keyframes ofType { 0% { width: 20% } 50% { width: 90% } 100% { width: 40% } }
@keyframes ofScan { 0% { top: 8% } 50% { top: 84% } 100% { top: 8% } }
@keyframes ofTicker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
@keyframes ofGlow { 0%,100% { box-shadow: 0 0 0 1px var(--c), 0 0 18px var(--c2) } 50% { box-shadow: 0 0 0 1px var(--c), 0 0 34px var(--c2) } }
@keyframes ofPing { 0% { transform: scale(1); opacity: .8 } 100% { transform: scale(2.2); opacity: 0 } }
@keyframes ofSpin { to { transform: rotate(360deg) } }
.of-dot { position: absolute; left: 0; top: 0; border-radius: 50%; offset-rotate: 0deg; animation: ofFlow var(--s) linear infinite; }
.of-packet { position: absolute; left: 0; top: 0; width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; offset-rotate: 0deg; animation: ofPacket 1.4s ease-in forwards; }
.of-bob { animation: ofBob 1.1s ease-in-out infinite; }
.of-type { animation: ofType 1.4s ease-in-out infinite; }
.of-scan { animation: ofScan 2.4s ease-in-out infinite; }
.of-glow { animation: ofGlow 2s ease-in-out infinite; }
.of-ping { animation: ofPing 1.6s ease-out infinite; }
.of-spin { animation: ofSpin 18s linear infinite; }
.of-ticker { animation: ofTicker var(--t) linear infinite; }
.of-ticker:hover { animation-play-state: paused; }
`;

const ago = (d, now) => {
  const s = Math.max(0, (now - new Date(d)) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
};
const at = (b) => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h });

function Face({ a, size = 38, working }) {
  return (
    <span className={`relative inline-flex flex-shrink-0 ${working ? 'of-bob' : ''}`}>
      <span className="rounded-full flex items-center justify-center text-white font-bold" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${a.color}, ${a.color}aa)`, boxShadow: `0 0 0 3px #fff, 0 0 0 4px ${a.color}66` }}>{a.name[0]}</span>
      {/* the screen on the desk */}
      <span className="absolute -right-3 -bottom-1.5 w-[26px] h-[18px] rounded-[4px] p-[3px] flex flex-col justify-center gap-[2px]" style={{ background: working ? '#0f2a4a' : '#E4E7EC', border: `1px solid ${working ? '#60a5fa' : '#D0D5DD'}`, boxShadow: working ? '0 0 10px #3b82f688' : 'none' }}>
        {[0, 0.3, 0.6].map((d) => <span key={d} className={`h-[2px] rounded ${working ? 'of-type' : ''}`} style={{ width: working ? undefined : '60%', background: working ? '#93c5fd' : '#98A2B3', animationDelay: `${d}s` }} />)}
      </span>
    </span>
  );
}

function Status({ a, now }) {
  if (a.state === 'paused') return <span className="text-[10px] font-bold text-[#B54708]">PAUSED</span>;
  if (a.state === 'working') return <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#175CD3]"><span className="w-1.5 h-1.5 rounded-full bg-[#2E90FA] ai-blink" />LIVE {elapsed(a.current.since, now)}</span>;
  return <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#067647]"><span className="w-1.5 h-1.5 rounded-full bg-[#12B76A]" />On duty</span>;
}

function Desk({ a, box, dept, now, pulse, onOpen }) {
  const working = a.state === 'working';
  const fresh = pulse && now - pulse < 4000;
  const say = working ? a.current.title : a.last?.text || 'Waiting for the first job';
  return (
    <button onClick={() => onOpen(a.key)} style={{ ...at(box), '--c': a.color, '--c2': `${a.color}55`, background: working ? `linear-gradient(160deg, ${a.color}18, #fff 60%)` : '#fff', border: `1px solid ${a.color}${working ? '' : '44'}`, outline: fresh ? `2px solid ${a.color}` : 'none', outlineOffset: 3 }}
      className={`rounded-2xl p-3 text-left flex flex-col transition-transform hover:-translate-y-0.5 ${working ? 'of-glow' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: a.color }}>{dept}</span>
        <Status a={a} now={now} />
      </div>
      <div className="mt-2 flex items-start gap-3.5 flex-1 min-h-0">
        <Face a={a} working={working} />
        <div className="relative min-w-0 flex-1 rounded-xl rounded-tl-sm px-2.5 py-1.5" style={{ background: working ? '#EFF8FF' : '#F2F4F7' }}>
          <p className="text-[10px] font-semibold text-[#101828]">{a.name} <span className="font-normal text-[#98A2B3]">· {working ? 'working on' : a.last ? ago(a.last.at, now) : 'ready'}</span></p>
          <p className="text-[10.5px] leading-snug text-[#344054] line-clamp-3">{say}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-[10px] text-[#667085]">
        <span><b className="text-[#101828]">{a.today.done}</b> done today</span>
        {!!a.today.queued && <span><b className="text-[#101828]">{a.today.queued}</b> queued</span>}
        {(a.subs || []).length > 0 && (
          <span className="ml-auto inline-flex items-center gap-1" title={`${a.subs.length} sub-agent${a.subs.length === 1 ? '' : 's'}`}>
            {a.subs.map((s) => <span key={s._id} className={`w-4 h-4 rounded-full text-[8px] font-bold text-white flex items-center justify-center ${s.state === 'working' ? 'ai-blink' : ''}`} style={{ background: s.state === 'paused' ? '#475569' : a.color }}>{s.name[0]}</span>)}
          </span>
        )}
      </div>
    </button>
  );
}

// Sade (lead researcher) sits in the sales office, feeding Tunde.
function LeadDesk({ a, box, now, pulse, onOpen }) {
  const working = a.state === 'working';
  const fresh = pulse && now - pulse < 4000;
  return (
    <button onClick={() => onOpen(a.key)} style={{ ...at(box), '--c': a.color, '--c2': `${a.color}55`, background: working ? `linear-gradient(160deg, ${a.color}18, #fff 60%)` : '#fff', border: `1px solid ${a.color}${working ? '' : '44'}`, outline: fresh ? `2px solid ${a.color}` : 'none', outlineOffset: 3 }}
      className={`rounded-2xl px-3 py-2 text-left flex flex-col transition-transform hover:-translate-y-0.5 ${working ? 'of-glow' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: a.color }}>Sales · leads</span>
        <Status a={a} now={now} />
      </div>
      <p className="mt-1 text-[10px] font-semibold text-[#101828] truncate">{a.name} <span className="font-normal text-[#98A2B3]">· {a.today.done} sweeps today</span></p>
      <p className="text-[10.5px] leading-snug text-[#344054] line-clamp-2">{working ? a.current.title : a.last?.text || 'Finds 100–200 fresh leads a day'}</p>
    </button>
  );
}

function Station({ box, icon: Icon, title, color, big, bigLabel, lines, spin }) {
  return (
    <div style={{ ...at(box), background: `linear-gradient(180deg, ${color}1f, #fff 75%)`, border: `1px solid ${color}55` }} className="rounded-2xl p-3 flex flex-col">
      <div className="flex items-center gap-1.5">
        <Icon size={13} style={{ color }} className={spin ? 'of-spin' : ''} />
        <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color }}>{title}</span>
      </div>
      <p className="mt-1.5 text-[24px] leading-none font-bold text-[#101828] tabular-nums">{big}</p>
      <p className="text-[10px] text-[#667085]">{bigLabel}</p>
      <div className="mt-auto space-y-0.5">
        {lines.map((l) => <p key={l} className="text-[10px] text-[#475467] truncate">{l}</p>)}
      </div>
    </div>
  );
}

function Flow({ d, color, active, burst }) {
  const s = active ? 1.1 : 3.2;
  return (
    <>
      {[0, 1, 2].map((i) => (
        <span key={i} className="of-dot" style={{ offsetPath: `path('${d}')`, width: active ? 6 : 4, height: active ? 6 : 4, margin: active ? '-3px 0 0 -3px' : '-2px 0 0 -2px', background: color, opacity: active ? 1 : 0.55, boxShadow: active ? `0 0 8px ${color}` : 'none', '--s': `${s}s`, animationDelay: `${-(s / 3) * i}s` }} />
      ))}
      {burst ? <span key={burst} className="of-packet" style={{ offsetPath: `path('${d}')`, background: color, boxShadow: `0 0 16px 3px ${color}` }} /> : null}
    </>
  );
}

function Ticker({ feed, agents }) {
  const who = (k) => agents.find((a) => a.key === k);
  const items = (feed || []).filter((f) => f.agent !== 'you').slice(0, 14);
  if (!items.length) return <span className="text-[11.5px] text-[#98A2B3]">Waiting for the first update…</span>;
  const row = items.map((f) => {
    const a = who(f.agent);
    return (
      <span key={f._id} className="inline-flex items-center gap-1.5 mr-8 text-[11.5px] text-[#475467] whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: a?.color || '#94a3b8' }} />
        <b className="font-semibold" style={{ color: a?.color || '#475467' }}>{a?.name || f.agent}</b>
        {String(f.text).slice(0, 110)}
      </span>
    );
  });
  return (
    <div className="overflow-hidden flex-1 min-w-0" style={{ maskImage: 'linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent)' }}>
      <div className="of-ticker inline-flex" style={{ '--t': `${Math.max(40, items.length * 7)}s` }}>{row}{row}</div>
    </div>
  );
}

export default function Office({ agents, metrics: m, pulses = {}, feed = [], connected, onOpen, description, actions }) {
  const now = useNow(1000);
  const [width, setWidth] = useState(0);
  const ro = useRef(null);
  const wrap = useCallback((el) => {
    ro.current?.disconnect();
    if (!el) return;
    ro.current = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.current.observe(el);
  }, []);
  const [clock, setClock] = useState('');
  useEffect(() => { setClock(new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', second: '2-digit' })); }, [now]);

  const A = Object.fromEntries(agents.map((a) => [a.key, a]));
  if (!A.bayo || !m) return null;
  const working = agents.filter((a) => a.state === 'working').length;
  const narrow = width && width < 820;
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(180deg, #F5F8FF, #F8FAFC 70%)', border: '1px solid #E4E7EC', boxShadow: '0 1px 2px rgba(16,24,40,.05)' }}>
      <style>{CSS}</style>
      {/* Hero */}
      <div className="px-5 pt-4 pb-3 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: connected ? '#D92D20' : '#475569' }}>
              <span className="relative flex w-1.5 h-1.5"><span className={`absolute inset-0 rounded-full bg-white ${connected ? 'of-ping' : ''}`} /><span className="relative w-1.5 h-1.5 rounded-full bg-white" /></span>
              {connected ? 'LIVE' : 'RECONNECTING'}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#98A2B3]">AI team · operations floor</span>
          </div>
          <div className="text-[20px] leading-tight font-semibold text-[#101828]">Live operations</div>
          {description && <p className="mt-1.5 text-[13px] text-[#475467] max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 flex-shrink-0">{actions}</div>}
      </div>

      {/* The wall screen */}
      <div className="flex items-center gap-3 px-5 py-2.5" style={{ borderTop: '1px solid #EAECF0', borderBottom: '1px solid #EAECF0', background: '#fff' }}>
        <span className="text-[11.5px] text-[#667085] tabular-nums flex-shrink-0">{clock} Lagos · {working ? `${working} at work` : 'all on standby'}</span>
        <Radio size={13} className="text-[#D0D5DD] flex-shrink-0" />
        <Ticker feed={feed} agents={agents} />
      </div>

      <div ref={wrap} className="overflow-hidden">
        {!width ? <div style={{ height: 360 }} />
          : narrow ? <div className="p-3"><div className="rounded-xl p-3" style={{ background: '#F9FAFB' }}><Pipeline agents={agents} metrics={m} pulses={pulses} onOpen={onOpen} /></div></div>
            : floor()}
      </div>
    </div>
  );

  // Desktop: the office floor, drawn at 1200×470 and scaled to fit.
  function floor() {
  const scale = width / W;
  const act = (k) => A[k]?.state === 'working' || (A[k]?.subs || []).some((s) => s.state === 'working');
  const colorOf = (c) => A[c]?.color || c;
  const goal = m.goal || { payingLagos: 0, target: 25, daysLeft: 0 };
  const fun = A.funmi;
  const bayo = A.bayo;

  return (
    <>
      {/* The floor */}
      <div className="relative" style={{ height: H * scale }}>
        <div className="absolute left-0 top-0" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0', backgroundImage: 'linear-gradient(rgba(16,24,40,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(16,24,40,.045) 1px, transparent 1px)', backgroundSize: '40px 40px' }}>
          <svg width={W} height={H} className="absolute inset-0 pointer-events-none">
            {OVERSIGHT.map((d) => <path key={d} d={d} fill="none" stroke={bayo.color} strokeOpacity={act('bayo') ? 0.55 : 0.22} strokeWidth="1.5" strokeDasharray="3 9" strokeLinecap="round" style={{ animation: `ofDash ${act('bayo') ? 0.8 : 2.4}s linear infinite` }} />)}
            {fun && REVIEW.map((d) => <path key={d} d={d} fill="none" stroke={fun.color} strokeOpacity={act('funmi') ? 0.6 : 0.25} strokeWidth="1.5" strokeDasharray="3 9" strokeLinecap="round" style={{ animation: `ofDash ${act('funmi') ? 0.8 : 2.4}s linear infinite reverse` }} />)}
            {PIPES.map((p) => (
              <g key={p.id}>
                <path d={p.d} fill="none" stroke={colorOf(p.color)} strokeOpacity="0.16" strokeWidth="10" strokeLinecap="round" />
                <path d={p.d} fill="none" stroke={colorOf(p.color)} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
              </g>
            ))}
          </svg>
          {PIPES.map((p) => {
            const src = p.from || p.id;
            return <Flow key={p.id} d={p.d} color={colorOf(p.color)} active={act(src)} burst={pulses[src] || 0} />;
          })}
          {OVERSIGHT.map((d) => (pulses.bayo ? <span key={`${d}${pulses.bayo}`} className="of-packet" style={{ offsetPath: `path('${d}')`, background: bayo.color, boxShadow: `0 0 14px 2px ${bayo.color}`, width: 9, height: 9 }} /> : null))}

          {/* Bayo's glass office */}
          <button onClick={() => onOpen('bayo')} className={`rounded-2xl px-4 py-2.5 text-left flex flex-col justify-between ${bayo.state === 'working' ? 'of-glow' : ''}`}
            style={{ ...at(BOX.bayo), '--c': bayo.color, '--c2': `${bayo.color}55`, background: 'linear-gradient(135deg, rgba(14,165,233,.12), #fff 70%)', border: `1px solid ${bayo.color}66`, backdropFilter: 'blur(4px)', outline: pulses.bayo && now - pulses.bayo < 4000 ? `2px solid ${bayo.color}` : 'none', outlineOffset: 3 }}>
            <div className="flex items-center gap-3">
              <Face a={bayo} size={34} working={bayo.state === 'working'} />
              <div className="min-w-0 flex-1 pl-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: bayo.color }}><Crown size={10} className="inline -mt-0.5 mr-1" />Growth HQ</span>
                  <Status a={bayo} now={now} />
                </div>
                <p className="text-[10.5px] text-[#475467] truncate">{bayo.state === 'working' ? bayo.current.title : bayo.last?.text || 'Watching the numbers'}</p>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-[10px] text-[#667085] mb-1"><span>Goal · 25 paying Lagos estates by 13 Mar</span><span><b className="text-[#101828] text-[12px]">{goal.payingLagos}</b>/{goal.target} · {goal.daysLeft}d left</span></div>
              <div className="h-1.5 rounded-full overflow-hidden bg-[#ECFDF3]"><div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, (goal.payingLagos / goal.target) * 100))}%`, background: 'linear-gradient(90deg,#34d399,#10b981)', boxShadow: '0 0 10px #10b98199' }} /></div>
            </div>
          </button>

          {A.chidi && (
            <>
              <svg className="absolute inset-0 pointer-events-none" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                {SUPERVISE.map((d) => <path key={d} d={d} fill="none" stroke={A.chidi.color} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />)}
              </svg>
              {SUPERVISE.map((d) => (pulses.chidi ? <span key={`${d}${pulses.chidi}`} className="of-packet" style={{ offsetPath: `path('${d}')`, background: A.chidi.color, boxShadow: `0 0 14px 2px ${A.chidi.color}`, width: 8, height: 8 }} /> : null))}
              <button onClick={() => onOpen('chidi')} className={`rounded-2xl px-4 py-2.5 text-left flex flex-col justify-between ${A.chidi.state === 'working' ? 'of-glow' : ''}`}
                style={{ ...at(BOX.chidi), '--c': A.chidi.color, '--c2': `${A.chidi.color}55`, background: `linear-gradient(135deg, ${A.chidi.color}14, #fff 70%)`, border: `1px solid ${A.chidi.color}66`, outline: pulses.chidi && now - pulses.chidi < 4000 ? `2px solid ${A.chidi.color}` : 'none', outlineOffset: 3 }}>
                <div className="flex items-center gap-3">
                  <Face a={A.chidi} size={34} working={A.chidi.state === 'working'} />
                  <div className="min-w-0 flex-1 pl-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: A.chidi.color }}><Megaphone size={10} className="inline -mt-0.5 mr-1" />Marketing · supervises Ada</span>
                      <Status a={A.chidi} now={now} />
                    </div>
                    <p className="text-[10.5px] text-[#344054] line-clamp-2">{A.chidi.state === 'working' ? A.chidi.current.title : A.chidi.last?.text || 'Reviews Ada\'s posts at 09:30 and 16:30'}</p>
                  </div>
                </div>
                <p className="text-[10px] text-[#667085]"><b className="text-[#101828]">{A.chidi.today.done}</b> done today · sets the week's themes for Ada and Kemi</p>
              </button>
            </>
          )}
          <Desk a={A.kemi} box={BOX.kemi} dept="Content" now={now} pulse={pulses.kemi} onOpen={onOpen} />
          <Desk a={A.ada} box={BOX.ada} dept="Social" now={now} pulse={pulses.ada} onOpen={onOpen} />
          <Station box={BOX.web} icon={Globe} spin title="Website" color="#38bdf8" big={m.site.visitors7} bigLabel="visitors this week"
            lines={[`${m.site.views24} views today`, `${m.site.visitorsChange >= 0 ? '+' : ''}${m.site.visitorsChange}% vs last week`, `fed by ${m.content.articles7} articles · ${m.social.posted7} posts`]} />
          {A.sade && <LeadDesk a={A.sade} box={BOX.sade} now={now} pulse={pulses.sade} onOpen={onOpen} />}
          <Desk a={A.tunde} box={BOX.tunde} dept="Sales" now={now} pulse={pulses.tunde} onOpen={onOpen} />
          <Station box={BOX.demos} icon={CalendarCheck} title="Demos & sign-ups" color="#a78bfa" big={m.demos.upcoming} bigLabel="demos ahead"
            lines={[`${m.signups.estates7} sign-ups this week`, `${m.signups.trials} on trial · ${m.signups.active} paying`, `${m.sales.total} in the pipeline`]} />
          <Desk a={A.ngozi} box={BOX.ngozi} dept="Customers" now={now} pulse={pulses.ngozi} onOpen={onOpen} />

          {/* Funmi's gate on the way out of Sales */}
          {fun && (
            <>
              <button onClick={() => onOpen('funmi')} title="Funmi checks every email before it's sent" className="absolute w-8 h-8 -ml-4 -mt-4 rounded-full flex items-center justify-center"
                style={{ left: GATE.x, top: GATE.y, background: '#fff', border: `2px solid ${fun.color}`, boxShadow: `0 0 ${act('funmi') ? 18 : 8}px ${fun.color}88` }}>
                {act('funmi') && <span className="absolute inset-0 rounded-full of-ping" style={{ border: `2px solid ${fun.color}` }} />}
                <ShieldCheck size={15} style={{ color: fun.color }} />
              </button>
              <span className="absolute text-[9.5px] font-semibold text-center leading-tight" style={{ left: GATE.x - 40, top: GATE.y + 22, width: 80, color: `${fun.color}` }}>Funmi checks every email</span>
              <span className="absolute text-[9.5px] text-[#98A2B3] text-center leading-tight" style={{ left: 432, top: 303, width: 66 }}>{m.sales.newProspects24} found · {m.sales.contacted24} emailed</span>

              {/* Funmi's quality desk */}
              <button onClick={() => onOpen('funmi')} className={`rounded-2xl px-4 py-2.5 text-left overflow-hidden ${fun.state === 'working' ? 'of-glow' : ''}`}
                style={{ ...at(BOX.funmi), '--c': fun.color, '--c2': `${fun.color}55`, background: 'linear-gradient(135deg, rgba(225,29,72,.1), #fff 70%)', border: `1px solid ${fun.color}66`, outline: pulses.funmi && now - pulses.funmi < 4000 ? `2px solid ${fun.color}` : 'none', outlineOffset: 3 }}>
                {fun.state === 'working' && <span className="absolute left-0 right-0 h-[2px] of-scan" style={{ background: `linear-gradient(90deg, transparent, ${fun.color}, transparent)`, boxShadow: `0 0 12px ${fun.color}` }} />}
                <div className="flex items-center gap-3">
                  <Face a={fun} size={34} working={fun.state === 'working'} />
                  <div className="min-w-0 flex-1 pl-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: fun.color }}><ShieldCheck size={10} className="inline -mt-0.5 mr-1" />Quality desk · reviews every room</span>
                      <Status a={fun} now={now} />
                    </div>
                    <p className="text-[10.5px] text-[#344054] line-clamp-1">{fun.state === 'working' ? fun.current.title : fun.last?.text || 'Waiting for the first check'}</p>
                  </div>
                </div>
                <p className="mt-1 text-[10px] text-[#667085]"><b className="text-[#101828]">{fun.today.done}</b> checks today · reads every email before it goes out</p>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 text-[10.5px] text-[#98A2B3]" style={{ borderTop: '1px solid #EAECF0', background: '#fff' }}>
        <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#667085]" />work flowing (a flash = just finished)</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t border-dashed" style={{ borderColor: bayo.color }} />Bayo oversees</span>
        {fun && <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t border-dashed" style={{ borderColor: fun.color }} />Funmi reviews</span>}
        <span className="ml-auto">Click any desk to open its department</span>
      </div>
    </>
  );
  }
}
