import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, PhoneOff, Phone, Volume2, VolumeX, Send, Check, X, SkipForward, ArrowLeft, ListChecks, MessageSquare, Users, ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { aiTeamAPI } from '../api';
import Spinner from '../components/ui/Spinner';
import { useNow, elapsed } from '../components/aiTeam/Pipeline';

// Admin → AI team → Standup call: a call with the whole team on deck. The
// team opens with its round (Bayo chairs, Funmi says what she caught), then
// you talk (microphone) or type, to everyone or to one agent (tap their
// tile), and they answer out loud. What they offer to do lands under
// Actions: start it, skip it, or leave it to start when the call ends.

const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const YOU = { key: 'you', name: 'You', role: 'Founder', color: '#334155' };
const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const CAN_SPEAK = typeof window !== 'undefined' && 'speechSynthesis' in window;
const PITCH = [1, 0.88, 1.12, 0.96, 1.2, 1.05, 0.92];
const RATE = [1.04, 1, 1.06, 0.98, 1.08, 1.02, 1];

const CSS = `
@keyframes callRing { 0% { transform: scale(1); opacity: .7 } 100% { transform: scale(1.55); opacity: 0 } }
@keyframes callBar { 0%,100% { transform: scaleY(.3) } 50% { transform: scaleY(1) } }
@keyframes callDot { 0%,80%,100% { opacity: .25; transform: translateY(0) } 40% { opacity: 1; transform: translateY(-3px) } }
@keyframes callDial { 0%,100% { transform: rotate(-12deg) } 50% { transform: rotate(12deg) } }
.call-ring { animation: callRing 1.3s ease-out infinite; background: var(--c); }
.call-bar { width: 3px; border-radius: 2px; background: currentColor; transform-origin: bottom; animation: callBar .8s ease-in-out infinite; }
.call-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; animation: callDot 1.2s infinite; }
.call-dial { animation: callDial .5s ease-in-out infinite; }
`;

// English system voices, Nigerian first, so each agent can sound different.
function useVoices() {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!CAN_SPEAK) return undefined;
    const rank = (v) => (/en-NG/i.test(v.lang) ? 0 : /en-GB/i.test(v.lang) ? 1 : /en-ZA|en-IE|en-AU/i.test(v.lang) ? 2 : 3);
    const load = () => setVoices(window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => rank(a) - rank(b)));
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  return voices;
}

function Bars({ color = '#fff' }) {
  return <span className="inline-flex items-end gap-[3px] h-3.5" style={{ color }}>{[0, 0.2, 0.4, 0.1].map((d) => <span key={d} className="call-bar h-full" style={{ animationDelay: `${d}s` }} />)}</span>;
}
function Dots({ color = '#fff' }) {
  return <span className="inline-flex items-center gap-1" style={{ color }}>{[0, 0.15, 0.3].map((d) => <span key={d} className="call-dot" style={{ animationDelay: `${d}s` }} />)}</span>;
}
function Avatar({ a, size = 28 }) {
  return <span className="rounded-full flex items-center justify-center text-white font-bold flex-shrink-0" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${a.color}, ${a.color}bb)` }}>{a.name[0]}</span>;
}

function Tile({ a, speaking, thinking, addressed, onClick }) {
  return (
    <button onClick={onClick} title={addressed ? 'Talking to everyone again' : `Talk to ${a.name}`}
      className="relative rounded-2xl overflow-hidden flex flex-col items-center justify-center min-h-[132px] sm:min-h-[168px] transition-all duration-200"
      style={{ background: `radial-gradient(circle at 50% 38%, ${a.color}${speaking ? '55' : '30'}, #0b1220 72%)`, boxShadow: speaking ? `0 0 0 3px ${a.color}, 0 0 32px ${a.color}55` : addressed ? '0 0 0 2px rgba(255,255,255,.75)' : 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
      <span className="relative">
        {speaking && <span className="absolute inset-0 rounded-full call-ring" style={{ '--c': a.color }} />}
        <span className="relative rounded-full flex items-center justify-center text-white font-bold w-14 h-14 sm:w-[72px] sm:h-[72px] text-[24px] sm:text-[30px]" style={{ background: `linear-gradient(135deg, ${a.color}, ${a.color}aa)` }}>{a.name[0]}</span>
      </span>
      <span className="absolute left-2.5 bottom-2 right-2.5 flex items-center justify-between gap-2">
        <span className="min-w-0 text-left">
          <span className="block text-[12.5px] font-semibold text-white truncate">{a.name}</span>
          <span className="block text-[10.5px] text-white/60 truncate">{a.role}</span>
        </span>
        {speaking ? <Bars color={a.color} /> : thinking ? <Dots color="rgba(255,255,255,.7)" /> : null}
      </span>
      {addressed && <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#0b1220]">YOU'RE ASKING</span>}
    </button>
  );
}

function Proposal({ p, who, onDecide, busy }) {
  const a = who(p.agent);
  return (
    <div className="rounded-xl p-3" style={{ border: '1px solid #EAECF0', borderLeft: `3px solid ${a.color}` }}>
      <div className="flex items-start gap-2.5">
        <Avatar a={a} size={26} />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-medium text-[#101828]">{p.title}</p>
          <p className="text-[11px] text-[#667085]">{a.name}{p.by && p.by !== p.agent ? ` · suggested by ${who(p.by).name}` : ''}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5">
        {p.status === 'proposed' ? (
          <>
            <button className="btn-ghost px-2 py-1 rounded-lg text-[11.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={busy} onClick={() => onDecide(p, false)}><X size={12} /> Skip</button>
            <button className="btn-primary px-2.5 py-1 rounded-lg text-[11.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={busy} onClick={() => onDecide(p, true)}>{busy ? <Spinner size={11} /> : <Check size={12} />} Start now</button>
          </>
        ) : <span className={`text-[11.5px] font-semibold ${p.status === 'started' ? 'text-[#067647]' : 'text-[#98A2B3]'}`}>{p.status === 'started' ? '✓ Started' : 'Skipped'}</span>}
      </div>
    </div>
  );
}

function Transcript({ lines, who, endRef }) {
  return (
    <div className="space-y-2.5">
      {lines.map((l, i) => {
        const me = l.agent === 'you';
        const a = who(l.agent);
        return (
          <div key={i} className={`flex gap-2 ${me ? 'flex-row-reverse' : ''}`}>
            {!me && <Avatar a={a} size={24} />}
            <div className={`rounded-2xl px-3 py-2 text-[12.5px] max-w-[85%] ${me ? 'rounded-tr-sm bg-[#101828] text-white' : 'rounded-tl-sm text-[#344054]'}`} style={me ? undefined : { background: `${a.color}10`, border: `1px solid ${a.color}2e` }}>
              {!me && <span className="block text-[11px] font-semibold" style={{ color: a.color }}>{a.name}</span>}
              {me && l.to && l.to !== 'team' && <span className="block text-[10.5px] text-white/60">to {who(l.to).name}</span>}
              {l.text}
              {!!l.checked?.length && <span className="block mt-1 text-[10.5px] text-[#98A2B3]">Checked: {l.checked.join(' · ')}</span>}
            </div>
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}

export default function TeamCall() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState([]);
  const [past, setPast] = useState([]);
  const [review, setReview] = useState(null);
  const [call, setCall] = useState(null);
  const [joining, setJoining] = useState(false);
  const [shown, setShown] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [speaking, setSpeaking] = useState(null);
  const [caption, setCaption] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [to, setTo] = useState('team');
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [voiceOn, setVoiceOn] = useState(CAN_SPEAK);
  const [panel, setPanel] = useState('transcript');
  const [deciding, setDeciding] = useState('');
  const [ending, setEnding] = useState(false);
  const voices = useVoices();
  const now = useNow(1000);

  const queue = useRef([]);
  const playing = useRef(false);
  const release = useRef(null);
  const voiceRef = useRef(voiceOn); voiceRef.current = voiceOn;
  const voicesRef = useRef(voices); voicesRef.current = voices;
  const recRef = useRef(null);
  const endRef = useRef(null);

  const who = useCallback((k) => (k === 'you' ? YOU : agents.find((a) => a.key === k) || { key: k, name: k, role: '', color: '#98A2B3' }), [agents]);
  const indexOf = useCallback((k) => Math.max(0, agents.findIndex((a) => a.key === k)), [agents]);

  useEffect(() => {
    aiTeamAPI.overview().then(({ data }) => setAgents(data.agents)).catch((e) => toast.error(errMsg(e)));
    aiTeamAPI.calls().then(({ data }) => setPast(data.items)).catch(() => {});
    return () => { CAN_SPEAK && window.speechSynthesis.cancel(); mic.current.on = false; mic.current.cancelled = true; recRef.current?.abort?.(); };
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [shown.length, thinking]);

  // ── Playback: one speaker at a time, out loud when the voice is on ──
  const speakLine = (l) => new Promise((resolve) => {
    const i = indexOf(l.agent);
    const u = new SpeechSynthesisUtterance(l.text);
    const vs = voicesRef.current;
    if (vs.length) u.voice = vs[i % vs.length];
    u.pitch = PITCH[i % PITCH.length]; u.rate = RATE[i % RATE.length];
    // Some browsers never fire onend: don't wait forever.
    const t = setTimeout(resolve, Math.max(4000, l.text.length * 95));
    u.onend = u.onerror = () => { clearTimeout(t); resolve(); };
    window.speechSynthesis.speak(u);
  });
  const play = async () => {
    if (playing.current) return;
    playing.current = true;
    while (queue.current.length) {
      const l = queue.current.shift();
      setSpeaking(l.agent); setCaption(l); setShown((s) => [...s, l]);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((res) => {
        release.current = res;
        if (voiceRef.current && CAN_SPEAK) speakLine(l).then(res);
        else setTimeout(res, Math.min(9000, Math.max(1800, l.text.length * 48)));
      });
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 250));
    }
    setSpeaking(null); setCaption(null);
    playing.current = false;
  };
  const enqueue = (lines) => { queue.current.push(...lines); play(); };
  const skip = () => {
    if (CAN_SPEAK) window.speechSynthesis.cancel();
    if (queue.current.length) setShown((s) => [...s, ...queue.current]);
    queue.current = [];
    release.current?.();
  };

  // ── Call ────────────────────────────────────────────────────────────
  const join = async (fresh = false) => {
    setJoining(true); setReview(null);
    try {
      const { data } = await aiTeamAPI.joinCall(fresh);
      setCall(data.call); setProposals(data.call.proposals || []); setShown([]);
      if (data.rejoined) { setShown(data.call.transcript); toast('Rejoined the call in progress'); } else enqueue(data.call.transcript);
    } catch (e) { toast.error(errMsg(e)); } finally { setJoining(false); }
  };

  const send = async (raw) => {
    const text = String(raw || '').trim();
    if (!text || thinking || !call || call.status !== 'live') return;
    skip();
    setShown((s) => [...s, { agent: 'you', to, text }]);
    setDraft('');
    setThinking(true);
    try {
      const { data } = await aiTeamAPI.callSay(call._id, text, to);
      setProposals(data.call.proposals || []);
      if (data.proposals?.length) toast.success(`${data.proposals.length} new action${data.proposals.length === 1 ? '' : 's'} proposed`);
      enqueue(data.lines);
    } catch (e) { toast.error(errMsg(e)); } finally { setThinking(false); }
  };
  const sendRef = useRef(send); sendRef.current = send;

  // The mic stays open until you tap it again (or press space): the browser
  // ends a recognition session at every pause, after silence or a network
  // blip, so each end quietly starts a new one and keeps what you've said.
  const mic = useRef({ on: false, cancelled: false, text: '', session: '', live: '', lang: 'en-NG', restarts: 0, fails: 0 });
  const finishMic = () => {
    const L = mic.current;
    const said = L.text.trim();
    setListening(false); setInterim('');
    L.text = '';
    if (said && !L.cancelled) sendRef.current(said);
    L.cancelled = false;
  };
  const startRec = () => {
    const L = mic.current;
    const rec = new SR();
    rec.lang = L.lang; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let finals = '', live = '';
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finals += `${t} `; else live += t;
      }
      L.session = finals; L.live = live; L.fails = 0;
      setInterim(`${L.text}${finals}${live}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'language-not-supported' && L.lang !== 'en-GB') { L.lang = 'en-GB'; return; }
      if (['not-allowed', 'service-not-allowed'].includes(e.error)) { L.on = false; L.cancelled = true; toast.error('Allow the microphone for this site to talk (the icon in the address bar)'); return; }
      if (e.error === 'audio-capture') { L.on = false; L.cancelled = true; toast.error('No microphone found'); return; }
      if (e.error === 'network' && ++L.fails > 3) { L.on = false; toast.error('Voice recognition lost its connection. Type instead, or try again.'); }
      // no-speech / aborted / a one-off network blip: keep listening
    };
    rec.onend = () => {
      // Whatever this session heard joins what came before.
      L.text += L.session || (L.live ? `${L.live} ` : '');
      L.session = ''; L.live = '';
      if (L.on && L.restarts++ < 60) {
        setTimeout(() => {
          if (!mic.current.on) { finishMic(); return; }
          try { startRec(); } catch { L.on = false; finishMic(); }
        }, 150);
        return;
      }
      L.on = false;
      finishMic();
    };
    rec.start();
    recRef.current = rec;
  };
  const toggleMic = () => {
    if (!SR) { toast('Voice needs Chrome, Edge or Safari. You can type instead.'); return; }
    const L = mic.current;
    if (L.on || listening) { L.on = false; recRef.current?.stop(); return; } // ends → sends what you said
    skip();
    Object.assign(L, { on: true, cancelled: false, text: '', session: '', live: '', restarts: 0, fails: 0 });
    try { startRec(); setListening(true); } catch (e) { L.on = false; toast.error(errMsg(e)); }
  };
  const cancelMic = () => { const L = mic.current; L.cancelled = true; L.on = false; recRef.current?.abort(); };

  // Space bar talks, like a walkie-talkie (when not typing).
  useEffect(() => {
    const key = (e) => {
      if (e.code !== 'Space' || e.repeat || !call || call.status !== 'live') return;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) return;
      e.preventDefault(); toggleMic();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const decide = async (p, start) => {
    setDeciding(p._id);
    try { const { data } = await aiTeamAPI.callAction(call._id, p._id, start); setProposals(data.call.proposals); if (start) toast.success(`${who(p.agent).name} is on it`); } catch (e) { toast.error(errMsg(e)); } finally { setDeciding(''); }
  };
  const end = async () => {
    const known = shown.length + queue.current.length; // everything said so far
    setEnding(true); mic.current.on = false; mic.current.cancelled = true; recRef.current?.abort?.(); skip();
    try {
      const { data } = await aiTeamAPI.endCall(call._id);
      setProposals(data.call.proposals);
      enqueue(data.call.transcript.slice(known)); // Bayo's wrap-up
      setCall(data.call);
      aiTeamAPI.calls().then(({ data: d }) => setPast(d.items)).catch(() => {});
    } catch (e) { toast.error(errMsg(e)); } finally { setEnding(false); }
  };
  const openPast = async (id) => {
    try { setReview((await aiTeamAPI.call(id)).data.call); } catch (e) { toast.error(errMsg(e)); }
  };

  const waiting = proposals.filter((p) => p.status === 'proposed').length;
  const live = call?.status === 'live';
  const thinkers = useMemo(() => (thinking ? (to === 'team' ? agents.map((a) => a.key) : [to]) : []), [thinking, to, agents]);

  // ── Lobby ───────────────────────────────────────────────────────────
  if (!call) {
    return (
      <div className="max-w-3xl mx-auto">
        <style>{CSS}</style>
        <Link to="/team" className="inline-flex items-center gap-1 text-[12.5px] text-[#667085] hover:text-[#101828] mb-4"><ArrowLeft size={14} /> AI team</Link>
        <div className="rounded-2xl p-6 sm:p-8 text-center text-white" style={{ background: 'radial-gradient(circle at 50% 0%, #1e293b, #0b1220 70%)' }}>
          <div className="flex justify-center -space-x-3 mb-5">
            {agents.map((a) => <span key={a.key} className="rounded-full ring-4 ring-[#0b1220]"><Avatar a={a} size={52} /></span>)}
          </div>
          <h1 className="text-[22px] font-semibold">Standup call</h1>
          <p className="mt-1.5 text-[13.5px] text-white/70 max-w-lg mx-auto">The whole team on one call. They give you their round, then ask anything: out loud with the mic (or the space bar) or by typing. Tap someone's tile to ask them directly.</p>
          <button className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[14px] font-semibold disabled:opacity-60" style={{ background: '#12B76A' }} disabled={joining || !agents.length} onClick={() => join(false)}>
            {joining ? <><Phone size={16} className="call-dial" /> Calling the team…</> : <><Phone size={16} /> Join the call</>}
          </button>
          {joining && <p className="mt-3 text-[12px] text-white/60">Everyone's reading the numbers and the last 24 hours. This takes a few seconds.</p>}
          {!SR && <p className="mt-3 text-[11.5px] text-white/50">This browser can't hear you, so you'll type. Chrome, Edge and Safari can do voice.</p>}
        </div>

        <div className="mt-6">
          <h2 className="text-[14px] font-semibold text-[#101828] mb-2">Past calls</h2>
          {past.length ? (
            <div className="glass-card divide-y divide-[#F2F4F7]">
              {past.map((c) => (
                <button key={c._id} className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-[#F9FAFB]" onClick={() => openPast(c._id)}>
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: c.status === 'live' ? '#ECFDF3' : '#F2F4F7', color: c.status === 'live' ? '#067647' : '#475467' }}><Users size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-[#101828] truncate">{c.status === 'live' ? 'In progress' : c.headline || 'Standup call'}</span>
                    <span className="block text-[11.5px] text-[#667085]">{new Date(c.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {c.questions} question{c.questions === 1 ? '' : 's'} · {c.started} action{c.started === 1 ? '' : 's'}</span>
                  </span>
                  <ChevronRight size={15} className="text-[#98A2B3]" />
                </button>
              ))}
            </div>
          ) : <p className="glass-card px-4 py-8 text-center text-[13px] text-[#667085]">No calls yet.</p>}
        </div>
        {review && (
          <div className="mt-4 glass-card p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-[13.5px] font-semibold text-[#101828]">{review.headline || 'Standup call'}</p>
              <button className="btn-ghost p-1 rounded-lg" onClick={() => setReview(null)}><X size={15} /></button>
            </div>
            <Transcript lines={review.transcript} who={who} />
            {!!review.proposals?.length && (
              <div className="mt-4 space-y-2">
                <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#667085]">Actions</p>
                {review.proposals.map((p) => <p key={p._id} className="text-[12.5px] text-[#344054]"><b style={{ color: who(p.agent).color }}>{who(p.agent).name}:</b> {p.title} <span className="text-[#98A2B3]">· {p.status}</span></p>)}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── On the call ─────────────────────────────────────────────────────
  return (
    <div>
      <style>{CSS}</style>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Stage */}
        <div className="rounded-2xl p-3 sm:p-4 flex flex-col" style={{ background: '#0b1220' }}>
          <div className="flex items-center justify-between gap-2 mb-3 px-1">
            <div className="flex items-center gap-2 min-w-0">
              {live ? <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold text-white" style={{ background: '#D92D20' }}><span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />LIVE</span>
                : <span className="rounded-full px-2 py-0.5 text-[10.5px] font-bold text-white/80 bg-white/10">ENDED</span>}
              <span className="text-[13px] font-semibold text-white truncate">Standup call</span>
              <span className="text-[12px] text-white/50 tabular-nums">{elapsed(call.createdAt, live ? now : new Date(call.endedAt || now))}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(speaking || queue.current.length > 0) && <button className="rounded-lg px-2 py-1 text-[11.5px] text-white/80 hover:bg-white/10 inline-flex items-center gap-1" onClick={skip} title="Skip to the end"><SkipForward size={13} /> Skip</button>}
              {CAN_SPEAK && <button className="rounded-lg p-1.5 text-white/80 hover:bg-white/10" onClick={() => { if (voiceOn) window.speechSynthesis.cancel(); setVoiceOn((v) => !v); }} title={voiceOn ? 'Mute the team' : 'Hear the team'}>{voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {agents.map((a) => (
              <Tile key={a.key} a={a} speaking={speaking === a.key} thinking={thinkers.includes(a.key)} addressed={to === a.key}
                onClick={() => live && setTo((t) => (t === a.key ? 'team' : a.key))} />
            ))}
          </div>

          {/* Captions */}
          <div className="mt-3 min-h-[64px] rounded-xl px-4 py-3 flex items-center" style={{ background: 'rgba(255,255,255,.05)' }}>
            {listening ? (
              <div className="flex items-start justify-between gap-3 w-full">
                <p className="text-[14px] text-white"><span className="text-[#12B76A] font-semibold mr-1.5">You{to !== 'team' ? ` → ${who(to).name}` : ''}:</span>{interim || <span className="text-white/50">Listening… take your time.</span>}
                  <span className="block mt-1 text-[11.5px] text-white/45">Tap the mic again (or press space) to send.</span></p>
                <button onClick={cancelMic} className="flex-shrink-0 rounded-lg px-2 py-1 text-[11.5px] text-white/70 hover:bg-white/10 inline-flex items-center gap-1"><X size={12} /> Cancel</button>
              </div>
            )
              : caption ? <p className="text-[14px] text-white leading-snug"><span className="font-semibold mr-1.5" style={{ color: who(caption.agent).color }}>{who(caption.agent).name}:</span>{caption.text}</p>
                : thinking ? <p className="text-[13px] text-white/60 inline-flex items-center gap-2"><Dots color="rgba(255,255,255,.6)" /> {to === 'team' ? 'The team is thinking' : `${who(to).name} is thinking`}</p>
                  : live ? <p className="text-[13px] text-white/50">{SR ? 'Tap the mic or press the space bar and ask anything.' : 'Type a question below.'} {to === 'team' ? 'Tap a tile to ask one person.' : `Asking ${who(to).name}. Tap their tile again for everyone.`}</p>
                    : <p className="text-[13px] text-white/70">Call ended{call.headline ? `: ${call.headline}` : ''}</p>}
          </div>

          {/* Controls */}
          {live ? (
            <div className="mt-3 flex items-center gap-2">
              <button onClick={toggleMic} disabled={thinking && !listening} title={listening ? 'Send what you said' : 'Talk (space bar)'}
                className="relative w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white disabled:opacity-50 transition"
                style={{ background: listening ? '#12B76A' : 'rgba(255,255,255,.12)' }}>
                {listening && <span className="absolute inset-0 rounded-full call-ring" style={{ '--c': '#12B76A' }} />}
                <span className="relative">{!SR ? <MicOff size={20} /> : listening ? <Send size={18} /> : <Mic size={20} />}</span>
              </button>
              <div className="flex-1 min-w-0 flex items-center rounded-full pl-4 pr-1 h-12" style={{ background: 'rgba(255,255,255,.08)' }}>
                <input className="flex-1 min-w-0 bg-transparent text-[13.5px] text-white placeholder:text-white/40 outline-none" value={draft} onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') send(draft); }}
                  placeholder={to === 'team' ? 'Ask the team anything…' : `Ask ${who(to).name}…`} />
                <button className="w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-40" style={{ background: '#059669' }} disabled={!draft.trim() || thinking} onClick={() => send(draft)}>{thinking ? <Spinner size={14} /> : <Send size={15} />}</button>
              </div>
              <button onClick={end} disabled={ending} title="End the call" className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white disabled:opacity-60" style={{ background: '#D92D20' }}>
                {ending ? <Spinner size={16} /> : <PhoneOff size={19} />}
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white bg-white/10 hover:bg-white/15 inline-flex items-center gap-1.5" onClick={() => navigate('/team')}><ArrowLeft size={14} /> Back to the AI team</button>
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5" style={{ background: '#12B76A' }} onClick={() => { setCall(null); join(true); }}><Phone size={14} /> New call</button>
            </div>
          )}
          {live && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 justify-center">
              {['How are we doing against the goal?', 'What did Funmi catch today?', 'What should I personally do today?', 'Who is falling behind and why?'].map((q) => (
                <button key={q} disabled={thinking} onClick={() => send(q)} className="rounded-full px-3 py-1 text-[11.5px] text-white/75 hover:text-white disabled:opacity-40" style={{ border: '1px solid rgba(255,255,255,.14)' }}>{q}</button>
              ))}
            </div>
          )}
        </div>

        {/* Side panel */}
        <div className="glass-card flex flex-col lg:h-[calc(100vh-150px)] lg:sticky lg:top-4 min-h-[320px]">
          <div className="p-2 border-b border-[#F2F4F7]">
            <div className="tabs w-full">
              <button className="tab flex-1 inline-flex items-center justify-center gap-1.5" style={panel === 'transcript' ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined} onClick={() => setPanel('transcript')}><MessageSquare size={13} /> Transcript</button>
              <button className="tab flex-1 inline-flex items-center justify-center gap-1.5" style={panel === 'actions' ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined} onClick={() => setPanel('actions')}><ListChecks size={13} /> Actions{waiting ? ` · ${waiting}` : ''}</button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {panel === 'transcript' ? (
              <>
                <Transcript lines={shown} who={who} endRef={endRef} />
                {thinking && <div className="mt-2 flex items-center gap-2 text-[12px] text-[#98A2B3]"><Dots color="#98A2B3" /> thinking</div>}
              </>
            ) : (
              <div className="space-y-2">
                {proposals.length ? proposals.map((p) => <Proposal key={p._id} p={p} who={who} busy={deciding === p._id} onDecide={decide} />)
                  : <p className="py-8 text-center text-[12.5px] text-[#667085]">Nothing proposed yet. Ask the team to do something and it shows up here.</p>}
                {live && waiting > 0 && <p className="pt-1 text-[11px] text-[#98A2B3]">Anything you don't skip starts when the call ends.</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
