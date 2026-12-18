import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic, MicOff, PhoneOff, Phone, Volume2, VolumeX, Send, Check, X, SkipForward, ArrowLeft, ListChecks, MessageSquare, Users, ChevronRight, Swords, Gavel, UserPlus, LogOut,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { aiTeamAPI } from '../api';
import Spinner from '../components/ui/Spinner';
import { useNow, elapsed } from '../components/aiTeam/Pipeline';
import { canRecord, startRecording } from '../utils/recorder';

// Admin → AI team → Standup call: a call with the whole team on deck (or
// just the agents you pick: one for a one-to-one). "Debate it" makes them
// argue a question out and land on a decision with an owner. The
// team opens with its round (Bayo chairs, Funmi says what she caught), then
// you talk (microphone) or type, to everyone or to one agent (tap their
// tile), and they answer out loud. What they offer to do lands under
// Actions: start it, skip it, or leave it to start when the call ends.

const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const YOU = { key: 'you', name: 'You', role: 'Founder', color: '#334155' };
const ME = { key: 'you', name: 'Michael', role: 'Founder', color: '#0EA5E9' }; // your own card on the call
const CAN_MIC = canRecord();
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

// English system voices, Nigerian first: only used as a fallback when an
// agent's own voice (made on the server) can't be fetched.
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

function Tile({ a, speaking, thinking, addressed, onClick, me, level = 0 }) {
  return (
    <button onClick={onClick} title={me ? (speaking ? 'Send what you said' : 'Talk (space bar)') : addressed ? 'Talking to everyone again' : `Talk to ${a.name}`}
      className="relative rounded-2xl overflow-hidden flex flex-col items-center justify-center min-h-[132px] sm:min-h-[168px] transition-all duration-200"
      style={{ background: `radial-gradient(circle at 50% 38%, ${a.color}${speaking ? '55' : '30'}, #0b1220 72%)`, boxShadow: speaking ? `0 0 0 3px ${a.color}, 0 0 32px ${a.color}55` : addressed ? '0 0 0 2px rgba(255,255,255,.75)' : 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
      <span className="relative">
        {speaking && <span className="absolute inset-0 rounded-full call-ring" style={{ '--c': a.color, ...(me ? { transform: `scale(${1 + Math.min(0.5, level)})` } : {}) }} />}
        <span className="relative rounded-full flex items-center justify-center text-white font-bold w-14 h-14 sm:w-[72px] sm:h-[72px] text-[24px] sm:text-[30px]" style={{ background: `linear-gradient(135deg, ${a.color}, ${a.color}aa)` }}>{a.name[0]}</span>
      </span>
      <span className="absolute left-2.5 bottom-2 right-2.5 flex items-center justify-between gap-2">
        <span className="min-w-0 text-left">
          <span className="block text-[12.5px] font-semibold text-white truncate">{a.name}</span>
          <span className="block text-[10.5px] text-white/60 truncate">{a.role}</span>
        </span>
        {speaking ? <Bars color={a.color} /> : thinking ? <Dots color="rgba(255,255,255,.7)" /> : me ? <Mic size={13} className="text-white/50" /> : null}
      </span>
      {me && <span className="absolute top-2 left-2 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">YOU</span>}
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
        ) : p.status === 'started' ? (
          <>
            <span className="text-[11.5px] font-semibold text-[#067647] mr-auto">✓ Logged · {a.name} is on it</span>
            <button className="btn-ghost px-2 py-1 rounded-lg text-[11.5px] inline-flex items-center gap-1 disabled:opacity-50" disabled={busy} onClick={() => onDecide(p, false)}>{busy ? <Spinner size={11} /> : <X size={12} />} Cancel</button>
          </>
        ) : <span className="text-[11.5px] font-semibold text-[#98A2B3]">Cancelled</span>}
      </div>
    </div>
  );
}

const KIND = { challenge: ['challenges', '#B42318', '#FEE4E2'], rebuttal: ['hits back', '#B54708', '#FEF0C7'], decision: ['decision', '#067647', '#D1FADF'] };

function Transcript({ lines, who, endRef }) {
  return (
    <div className="space-y-2.5">
      {lines.map((l, i) => {
        const me = l.agent === 'you';
        const a = who(l.agent);
        return (
          <div key={i} className={`flex gap-2 ${me ? 'flex-row-reverse' : ''}`}>
            {!me && <Avatar a={a} size={24} />}
            <div className={`rounded-2xl px-3 py-2 text-[12.5px] max-w-[85%] ${me ? 'rounded-tr-sm bg-[#101828] text-white' : 'rounded-tl-sm text-[#344054]'}`} style={me ? undefined : l.kind === 'decision' ? { background: '#ECFDF3', border: '1.5px solid #12B76A' } : { background: `${a.color}10`, border: `1px solid ${a.color}2e` }}>
              {!me && (
                <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: a.color }}>{a.name}
                  {KIND[l.kind] && <span className="rounded-full px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wide inline-flex items-center gap-0.5" style={{ color: KIND[l.kind][1], background: KIND[l.kind][2] }}>{l.kind === 'decision' && <Gavel size={9} />}{KIND[l.kind][0]}</span>}
                </span>
              )}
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

// Quick prompts before the conversation has given the team anything to go on.
const START_PROMPTS = {
  debate: ['Fastest way to 5 paying estates this month?', 'Facility managers or residents\' associations first?', 'What should we stop doing right now?'],
  ask: ['How are we doing against the goal?', 'What should I personally do today?'],
};

export default function TeamCall() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [topic, setTopic] = useState('');
  const [picked, setPicked] = useState(() => (params.get('with') ? params.get('with').split(',').filter(Boolean) : null)); // null = everyone
  const [decisions, setDecisions] = useState([]);
  const [agents, setAgents] = useState([]);
  const [past, setPast] = useState([]);
  const [review, setReview] = useState(null);
  const [call, setCall] = useState(null);
  // Quick prompts follow the conversation: each turn the team suggests what
  // to ask or argue next (server call.js setPrompts); these until then.
  const [prompts, setPrompts] = useState(START_PROMPTS);
  const takePrompts = (c) => { if (c?.prompts?.debate?.length || c?.prompts?.ask?.length) setPrompts({ debate: c.prompts.debate || [], ask: c.prompts.ask || [] }); };
  const [joining, setJoining] = useState(false);
  const [shown, setShown] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [speaking, setSpeaking] = useState(null);
  const [caption, setCaption] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [to, setTo] = useState('team');
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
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

  const answered = useRef(null); // StrictMode runs the mount effect twice
  const loadPast = () => aiTeamAPI.calls().then(({ data }) => setPast(data.items)).catch(() => {});
  useEffect(() => {
    aiTeamAPI.overview().then(({ data }) => setAgents(data.agents)).catch((e) => toast.error(errMsg(e)));
    loadPast();
    // Answered from the incoming-call card (?join=<id>): pick up that call.
    const ringId = params.get('join');
    if (ringId && answered.current !== ringId) {
      answered.current = ringId;
      setParams((p) => { const n = new URLSearchParams(p); n.delete('join'); return n; }, { replace: true });
      aiTeamAPI.answerCall(ringId).catch(() => {}).finally(() => rejoin(ringId, true));
    }
    return () => {
      stopAudio.current?.(); if (CAN_SPEAK) window.speechSynthesis.cancel();
      recRef.current?.cancel?.(); recRef.current = null;
      audioFor.current.forEach((pr) => pr.then((u) => URL.revokeObjectURL(u)).catch(() => {}));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [shown.length, thinking]);

  // ── Playback: one speaker at a time, out loud when the voice is on ──
  // Each agent speaks in their own voice, made on the server (POST
  // /calls/voice, usually prewarmed when the line was written): fetched as
  // soon as a line arrives, then played in order through one audio element.
  // If a line's audio can't be fetched or played, the browser's built-in
  // voice says it instead; if that fails too, the caption stays up and a
  // warning shows. Browsers only allow audio that starts from a click, so
  // every button that leads to the team talking calls unlockSpeech() first.
  const [voiceIssue, setVoiceIssue] = useState(false);
  const [testing, setTesting] = useState(false);
  const player = useRef(null);
  const audioFor = useRef(new Map()); // `${agent}|${text}` → Promise<object URL>
  const stopAudio = useRef(null);
  const lineKey = (l) => `${l.agent}|${l.text}`;
  // A line is fetched and played a sentence or two at a time (split the same
  // way as the server's voice.chunks), so the first words start in a couple
  // of seconds instead of after the whole line is made.
  const chunks = (text) => (String(text).match(/[^.!?]+[.!?]*\s*/g) || [String(text)]).reduce((acc, x) => {
    if (acc.length && (acc[acc.length - 1] + x).length < 90) acc[acc.length - 1] += x; else acc.push(x);
    return acc;
  }, []).map((x) => x.trim()).filter(Boolean);
  const piecesOf = (l) => chunks(l.text).map((text) => ({ agent: l.agent, text }));
  const prefetch = (lines) => {
    for (const l of lines.flatMap((x) => (x?.text && x.agent !== 'you' ? piecesOf(x) : []))) {
      if (audioFor.current.has(lineKey(l))) continue;
      const pr = aiTeamAPI.callVoice(l.agent, l.text).then(({ data }) => URL.createObjectURL(data));
      pr.catch(() => audioFor.current.delete(lineKey(l)));
      audioFor.current.set(lineKey(l), pr);
    }
  };
  const getPlayer = () => {
    if (!player.current) { player.current = new Audio(); player.current.preload = 'auto'; }
    return player.current;
  };
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';
  const unlockSpeech = () => {
    // Not while a line is playing through the player: that would cut it off.
    if (!stopAudio.current) { const el = getPlayer(); el.src = SILENT; el.play().catch(() => {}); }
    if (CAN_SPEAK) window.speechSynthesis.resume(); // a cancel() can leave Chrome paused for good
  };
  const forget = (l) => {
    const pr = audioFor.current.get(lineKey(l));
    audioFor.current.delete(lineKey(l));
    pr?.then((u) => setTimeout(() => URL.revokeObjectURL(u), 1000)).catch(() => {});
  };
  // The agent's own voice, piece by piece → true once it has all played;
  // otherwise the rest of the line (from the piece that failed) is returned
  // for the browser's voice to say.
  const playOwnVoice = async (l) => {
    const pieces = piecesOf(l);
    prefetch([l]);
    for (let i = 0; i < pieces.length; i++) {
      const stopped = { v: false };
      // eslint-disable-next-line no-await-in-loop
      const ok = await playPiece(pieces[i], stopped);
      if (stopped.v) { pieces.slice(i + 1).forEach(forget); return true; }
      if (!ok) { pieces.slice(i).forEach(forget); return { ...l, text: pieces.slice(i).map((p) => p.text).join(' ') }; }
    }
    return true;
  };
  const playPiece = async (l, stopped) => {
    let url;
    try {
      url = await Promise.race([audioFor.current.get(lineKey(l)), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 10_000))]);
    } catch { return false; }
    const el = getPlayer();
    return new Promise((resolve) => {
      let done = false;
      let guard = setTimeout(() => finish(true), 90_000);
      function finish(ok) {
        if (done) return;
        done = true; clearTimeout(guard);
        el.onended = null; el.onerror = null; stopAudio.current = null;
        forget(l);
        resolve(ok);
      }
      stopAudio.current = () => { el.pause(); stopped.v = true; finish(true); };
      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.src = url;
      el.play().then(() => {
        // Once playing, give up only if it runs far past its length.
        if (Number.isFinite(el.duration) && el.duration > 0) { clearTimeout(guard); guard = setTimeout(() => finish(true), (el.duration + 4) * 1000); }
      }).catch(() => finish(false));
    });
  };
  // Fallback: the browser's voice, a sentence at a time. Chrome's speech queue
  // can wedge and never start again, so a sentence that hasn't started within
  // 3 s clears the queue and is said once more; still nothing → give up.
  const spoken = useRef([]); // Chrome drops utterances it garbage-collects mid-line
  const browserSpeak = (l) => new Promise((resolve) => {
    if (!CAN_SPEAK) { resolve(false); return; }
    const ss = window.speechSynthesis;
    const i = indexOf(l.agent);
    const vs = voicesRef.current;
    const parts = (l.text.match(/[^.!?]+[.!?]*\s*/g) || [l.text]).reduce((acc, x) => {
      if (acc.length && (acc[acc.length - 1] + x).length < 180) acc[acc.length - 1] += x; else acc.push(x);
      return acc;
    }, []).map((x) => x.trim()).filter(Boolean);
    if (!parts.length) { resolve(true); return; }
    let settled = false;
    let started = false;
    let retried = false;
    let startTimer = null;
    let gen = 0; // a retry's cancel() can fire end/error on the old utterances
    const hard = setTimeout(() => settle(true), Math.max(6000, l.text.length * 95));
    function settle(ok) {
      if (settled) return;
      settled = true; clearTimeout(hard); clearTimeout(startTimer);
      spoken.current = []; stopAudio.current = null;
      resolve(ok);
    }
    const speakAll = () => {
      ss.cancel(); ss.resume();
      const mine = ++gen;
      let left = parts.length;
      spoken.current = parts.map((text) => {
        const u = new SpeechSynthesisUtterance(text);
        if (vs.length) { u.voice = vs[i % vs.length]; u.lang = u.voice.lang; }
        u.pitch = PITCH[i % PITCH.length]; u.rate = RATE[i % RATE.length];
        u.onstart = () => { if (mine === gen) started = true; };
        u.onend = () => { if (mine === gen && --left <= 0) settle(true); };
        u.onerror = (e) => { if (mine === gen && e.error !== 'interrupted' && e.error !== 'canceled') settle(started); };
        ss.speak(u);
        return u;
      });
      clearTimeout(startTimer);
      startTimer = setTimeout(() => {
        if (started || settled) return;
        if (!retried) { retried = true; speakAll(); } else { ss.cancel(); settle(false); }
      }, 3000);
    };
    stopAudio.current = () => { ss.cancel(); settle(true); };
    speakAll();
  });
  const readingTime = (l) => Math.min(9000, Math.max(1800, l.text.length * 48));
  const speakLine = async (l) => {
    const rest = await playOwnVoice(l);
    if (rest === true) return;
    if (!voiceRef.current) return;
    if (await browserSpeak(rest)) return;
    setVoiceIssue(true);
    await new Promise((r) => setTimeout(r, readingTime(l)));
  };
  const testVoices = async () => {
    setTesting(true);
    unlockSpeech();
    try {
      const chair = agents.find((a) => a.key === 'bayo') || agents[0] || { key: 'bayo', name: 'Bayo' };
      const line = { agent: chair.key, text: `This is ${chair.name}. Can you hear me clearly?` };
      if ((await playOwnVoice(line)) === true) {
        setVoiceIssue(false);
        toast(`That was ${chair.name}'s own voice. If you heard nothing, check the computer's volume and output device.`, { duration: 9000 });
      } else if (await browserSpeak(line)) {
        setVoiceIssue(false);
        toast(`${chair.name}'s own voice didn't load, so that was the browser's voice. The team will use it until the voice server answers.`, { duration: 9000 });
      } else {
        setVoiceIssue(true);
        toast('The voices couldn\'t be played: the voice server didn\'t answer and the browser blocked its own voice. Captions still work.', { duration: 9000 });
      }
      if (!voiceOn) setVoiceOn(true);
    } finally { setTesting(false); }
  };
  const play = async () => {
    if (playing.current) return;
    playing.current = true;
    while (queue.current.length) {
      const l = queue.current.shift();
      setSpeaking(l.agent); setCaption(l); setShown((s) => [...s, l]);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((res) => {
        // Never let one line hold the queue: past this, move on regardless.
        const watchdog = setTimeout(() => { stopAudio.current?.(); res(); }, Math.max(45_000, l.text.length * 150));
        const done = () => { clearTimeout(watchdog); res(); };
        release.current = done;
        if (voiceRef.current) speakLine(l).then(done);
        else setTimeout(done, readingTime(l));
      });
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 250));
    }
    setSpeaking(null); setCaption(null);
    playing.current = false;
  };
  // The call that's live right now: anything that comes back after Michael
  // ended (or left) it is dropped, so an ended call stays silent.
  const liveId = useRef(null);
  useEffect(() => { liveId.current = call?.status === 'live' ? call._id : null; }, [call?._id, call?.status]);
  const still = (id) => liveId.current === id;
  const enqueue = (lines) => { if (!liveId.current || !lines?.length) return; prefetch(lines); queue.current.push(...lines); play(); };
  // Someone dropped off, or the chair brought someone in: the tiles follow.
  const takeRoster = (data) => {
    if (!data?.roster) return;
    const members = data.roster.members?.length ? data.roster.members : data.call?.members;
    setCall((c) => (c ? { ...c, members: members || c.members, chair: data.call?.chair ?? c.chair } : c));
    for (const k of data.roster.left || []) toast(`${who(k).name} left the call`);
    for (const k of data.roster.joined || []) toast.success(`${who(k).name} joined the call`);
  };
  const stopVoice = () => { stopAudio.current?.(); if (CAN_SPEAK) window.speechSynthesis.cancel(); };
  const skip = () => {
    stopVoice();
    if (queue.current.length) setShown((s) => [...s, ...queue.current]);
    queue.current = [];
    release.current?.();
  };

  // ── Call ────────────────────────────────────────────────────────────
  const join = async (fresh = false, members = picked) => {
    unlockSpeech();
    setJoining(true); setReview(null);
    try {
      const { data } = await aiTeamAPI.joinCall(fresh, members?.length ? members : undefined, topic.trim() || undefined);
      setTopic('');
      liveId.current = data.call.status === 'live' ? data.call._id : null;
      setCall(data.call); setProposals(data.call.proposals || []); setDecisions(data.call.decisions || []); setShown([]);
      setPrompts(START_PROMPTS); takePrompts(data.call);
      setAutoRun(Boolean(data.call.chair) && data.call.agenda?.some((x) => !x.done));
      if (data.rejoined) { setShown(data.call.transcript); toast('Rejoined the call in progress'); } else enqueue(data.call.transcript);
    } catch (e) { toast.error(errMsg(e)); } finally { setJoining(false); }
  };

  // Back into a call that's still going: everything said so far, no restart.
  // answering: picking up a call an agent rang you with, so hear why they rang.
  const rejoin = async (id, answering = false) => {
    unlockSpeech();
    setJoining(true); setReview(null);
    try {
      const { data } = await aiTeamAPI.call(id);
      const c = data.call;
      if (c.status !== 'live') { setReview(c); toast('That call has already ended'); return; }
      liveId.current = c._id;
      setCall(c); setProposals(c.proposals || []); setDecisions(c.decisions || []);
      setPrompts(START_PROMPTS); takePrompts(c); setTo('team');
      setAutoRun(false);
      const transcript = c.transcript || [];
      const last = transcript.length - 1;
      const opening = answering && last >= 0 && transcript[last].agent !== 'you' ? [transcript[last]] : [];
      setShown(opening.length ? transcript.slice(0, -1) : transcript);
      enqueue(opening);
      toast(answering ? `You joined ${who(c.calledBy || c.chair || 'bayo').name}'s call` : 'Rejoined the call');
    } catch (e) { toast.error(errMsg(e)); } finally { setJoining(false); }
  };
  // Pick a finished meeting up again: the chair says what has happened since.
  const resume = async (id) => {
    unlockSpeech();
    setJoining(true); setReview(null);
    try {
      const { data } = await aiTeamAPI.resumeCall(id);
      const c = data.call;
      const lines = data.lines || [];
      liveId.current = c._id;
      setCall(c); setProposals(c.proposals || []); setDecisions(c.decisions || []);
      setShown((c.transcript || []).slice(0, Math.max(0, (c.transcript || []).length - lines.length)));
      setPrompts(START_PROMPTS); takePrompts(c); setTo('team'); setAutoRun(false);
      enqueue(lines);
      loadPast();
    } catch (e) { toast.error(errMsg(e)); } finally { setJoining(false); }
  };
  // Step out without ending it: the team keeps the call open for you.
  const leave = () => {
    skip(); cancelMic(); setAutoRun(false);
    liveId.current = null;
    setCall(null);
    loadPast();
    toast('You left the call. It stays open, so rejoin any time.');
  };
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const addAgent = async (k) => {
    if (!call || adding) return;
    skip(); unlockSpeech();
    setAddOpen(false); setAdding(true);
    setShown((s) => [...s, { agent: 'you', to: 'team', text: `Bringing in ${who(k).name}.` }]);
    try {
      const { data } = await aiTeamAPI.callAdd(call._id, [k]);
      if (!still(call._id)) return;
      setCall((c) => ({ ...c, members: data.call.members, chair: data.call.chair }));
      takeRoster(data);
      takePrompts(data.call);
      enqueue(data.lines);
    } catch (e) { toast.error(errMsg(e)); } finally { setAdding(false); }
  };

  const send = async (raw) => {
    const text = String(raw || '').trim();
    if (!text || thinking || !call || call.status !== 'live') return;
    skip();
    unlockSpeech();
    setShown((s) => [...s, { agent: 'you', to, text }]);
    setDraft('');
    setThinking(true);
    try {
      const { data } = await aiTeamAPI.callSay(call._id, text, to);
      if (!still(call._id)) return;
      setProposals(data.call.proposals || []);
      takePrompts(data.call); takeRoster(data);
      if (data.roster?.left?.includes(to)) setTo('team');
      if (data.proposals?.length) toast.success(`${data.proposals.length} task${data.proposals.length === 1 ? '' : 's'} logged`);
      enqueue(data.lines);
    } catch (e) { toast.error(errMsg(e)); } finally { setThinking(false); }
  };
  const sendRef = useRef(send); sendRef.current = send;

  // The agents argue it out and land on a decision.
  const debate = async (raw) => {
    const topic = String(raw || '').trim();
    if (thinking || !call || call.status !== 'live') return;
    skip();
    setShown((s) => [...s, { agent: 'you', to: 'team', text: `⚔️ Debate it: ${topic || 'the fastest way to our next paying estates'}` }]);
    setDraft('');
    setThinking(true);
    try {
      const { data } = await aiTeamAPI.callDebate(call._id, topic);
      if (!still(call._id)) return;
      setCall((c) => ({ ...c, members: data.call.members }));
      takeRoster(data);
      takePrompts(data.call);
      setProposals(data.call.proposals || []);
      setDecisions(data.call.decisions || []);
      enqueue(data.lines);
      if (data.decision) toast.success(`Decision: ${data.decision.summary}`, { duration: 6000 });
    } catch (e) { toast.error(errMsg(e)); } finally { setThinking(false); }
  };

  // The mic records until you tap it again (or press space), then the
  // server transcribes it. Works in every browser; nothing stops it early.
  const [level, setLevel] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const toggleMic = async () => {
    if (!CAN_MIC) { toast('This browser can\'t use the microphone here. You can type instead.'); return; }
    if (recRef.current) {
      const rec = recRef.current;
      recRef.current = null;
      setListening(false); setLevel(0);
      const { blob, seconds, silent } = rec.stop();
      if (seconds < 0.6 || silent) { toast(silent ? 'I didn\'t hear anything. Check the mic is on and not muted.' : 'That was too short. Hold on a little longer.'); return; }
      setTranscribing(true);
      try {
        const { data } = await aiTeamAPI.transcribe(blob);
        if (!data.text) { toast('I couldn\'t make that out. Try again a bit closer to the mic.'); return; }
        sendRef.current(data.text);
      } catch (e) { toast.error(errMsg(e)); } finally { setTranscribing(false); }
      return;
    }
    skip();
    try {
      recRef.current = await startRecording({ onLevel: setLevel });
      setListening(true);
    } catch (e) {
      recRef.current = null;
      toast.error(e?.name === 'NotAllowedError' ? 'Allow the microphone for this site (the icon in the address bar), then try again' : e?.name === 'NotFoundError' ? 'No microphone found' : `Microphone: ${e?.message || e}`);
    }
  };
  const cancelMic = () => { recRef.current?.cancel(); recRef.current = null; setListening(false); setLevel(0); };
  // A long monologue is still sent: stop after 2 minutes.
  useEffect(() => {
    if (!listening) return undefined;
    const t = setTimeout(() => { if (recRef.current) toggleMic(); }, 120_000);
    return () => clearTimeout(t);
  });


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
    try { const { data } = await aiTeamAPI.callAction(call._id, p._id, start); setProposals(data.call.proposals); toast.success(start ? `${who(p.agent).name} is on it` : `Cancelled: ${p.title}`); } catch (e) { toast.error(errMsg(e)); } finally { setDeciding(''); }
  };
  // Over at once: audio and mic stop, nothing more is said and anything that
  // comes back late is dropped. The server writes the wrap-up afterwards.
  const end = async () => {
    const id = call._id;
    liveId.current = null;
    setAutoRun(false); cancelMic(); skip(); queue.current = [];
    setCall((c) => (c ? { ...c, status: 'ended', endedAt: new Date().toISOString() } : c));
    setEnding(true);
    try {
      const { data } = await aiTeamAPI.endCall(id, true);
      if (data?.call) { setProposals(data.call.proposals || []); setCall((c) => (c?._id === id ? { ...c, ...data.call } : c)); }
      loadPast();
    } catch (e) { toast.error(errMsg(e)); } finally { setEnding(false); }
  };
  // ── The chair runs the meeting ──────────────────────────────────────
  // When everyone has finished speaking (and you're not talking), the chair
  // takes the meeting on to the next part. Talk or type any time to cut in.
  const [autoRun, setAutoRun] = useState(false);
  const [nextBusy, setNextBusy] = useState(false);
  const fails = useRef(0);
  const runNext = async () => {
    setNextBusy(true);
    try {
      const { data } = await aiTeamAPI.callNext(call._id);
      if (!still(call._id)) return;
      setCall((c) => ({ ...c, agenda: data.call.agenda }));
      takeRoster(data);
      setProposals(data.call.proposals || []);
      setDecisions(data.call.decisions || []);
      takePrompts(data.call);
      if (data.lines?.length) { fails.current = 0; enqueue(data.lines); } else if (++fails.current >= 3) { setAutoRun(false); toast('The meeting paused. Press “Let Bayo run it” to carry on.'); }
      if (data.started) toast.success(`${who(call.chair || 'bayo').name} put ${data.started} task${data.started === 1 ? '' : 's'} to work`);
      // Only you end the call: when the chair has been through the agenda he
      // hands back to you and waits until you speak.
      if (data.wrapped || data.done) {
        setAutoRun(false);
        if (data.wrapped) toast(`${who(call.chair || 'bayo').name} has been through the agenda. Ask anything else, or end the call when you're done.`, { duration: 6000 });
      }
    } catch (e) {
      if (++fails.current >= 3) { setAutoRun(false); toast.error(errMsg(e)); }
    } finally { setNextBusy(false); }
  };
  const idle = call?.status === 'live' && !speaking && !thinking && !listening && !transcribing && !nextBusy && !ending && queue.current.length === 0 && !playing.current;
  useEffect(() => {
    if (!idle) return undefined;
    if (!autoRun) return undefined;
    const t = setTimeout(runNext, fails.current ? 4000 : 700);
    return () => clearTimeout(t);
  }, [idle, autoRun]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPast = async (id) => {
    try { setReview((await aiTeamAPI.call(id)).data.call); } catch (e) { toast.error(errMsg(e)); }
  };

  const waiting = proposals.filter((p) => p.status === 'proposed').length;
  const logged = proposals.filter((p) => p.status === 'started').length;
  const live = call?.status === 'live';
  const crew = call?.members?.length ? agents.filter((a) => call.members.includes(a.key)) : agents;
  const thinkers = thinking ? (to === 'team' ? crew.map((a) => a.key) : [to]) : [];
  const title = !call ? '' : `${crew.length === agents.length ? 'Meeting · the whole team' : crew.length === 1 ? `One-to-one with ${crew[0].name}` : `Meeting · ${crew.map((a) => a.name).join(', ')}`}${call.topic ? ` · ${call.topic}` : ''}`;
  const chosen = picked?.length ? agents.filter((a) => picked.includes(a.key)) : agents;
  const togglePick = (k) => setPicked((p) => {
    const cur = p?.length ? p : agents.map((a) => a.key);
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
    return next.length === agents.length ? null : next.length ? next : [k];
  });

  // ── Lobby ───────────────────────────────────────────────────────────
  if (!call) {
    return (
      <div className="max-w-3xl mx-auto">
        <style>{CSS}</style>
        <Link to="/team" className="inline-flex items-center gap-1 text-[12.5px] text-[#667085] hover:text-[#101828] mb-4"><ArrowLeft size={14} /> AI team</Link>
        <div className="rounded-2xl p-6 sm:p-8 text-center text-white" style={{ background: 'radial-gradient(circle at 50% 0%, #1e293b, #0b1220 70%)' }}>
          <h1 className="text-[22px] font-semibold">Call the team</h1>
          <p className="mt-1.5 text-[13.5px] text-white/70 max-w-lg mx-auto">Everyone, a few of them, or one-to-one. Say what it's about, or leave it blank and they'll ask. Talk with the mic (or the space bar) or type. Every task you agree is logged straight away, and they tell you when it's all done.</p>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">Who's on the call · tap to choose</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {agents.map((a) => {
              const on = chosen.some((x) => x.key === a.key);
              return (
                <button key={a.key} onClick={() => togglePick(a.key)} className="flex flex-col items-center gap-1.5 w-[72px] transition" style={{ opacity: on ? 1 : 0.38 }}>
                  <span className="relative rounded-full" style={{ boxShadow: on ? `0 0 0 3px #0b1220, 0 0 0 5px ${a.color}` : 'none' }}>
                    <Avatar a={a} size={52} />
                    {on && <span className="absolute -right-0.5 -bottom-0.5 w-5 h-5 rounded-full bg-[#12B76A] border-2 border-[#0b1220] flex items-center justify-center"><Check size={11} /></span>}
                  </span>
                  <span className="text-[12px] font-semibold leading-tight">{a.name}</span>
                  <span className="text-[10px] text-white/50 leading-tight -mt-1">{a.role}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-center gap-3 text-[12px]">
            <button className="text-white/60 hover:text-white underline-offset-2 hover:underline" onClick={() => setPicked(null)}>Everyone</button>
          </div>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !joining && agents.length) join(false); }} maxLength={500}
            placeholder="What's this meeting about? (optional)"
            className="mt-5 w-full max-w-md mx-auto block rounded-full px-4 py-2.5 text-[13.5px] text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-[#12B76A]" style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.16)' }} />
          <button className="mt-4 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[14px] font-semibold disabled:opacity-60" style={{ background: '#12B76A' }} disabled={joining || !agents.length} onClick={() => join(false)}>
            {joining ? <><Phone size={16} className="call-dial" /> Calling…</> : <><Phone size={16} /> {chosen.length === agents.length ? 'Call the whole team' : chosen.length === 1 ? `Call ${chosen[0].name}` : `Call ${chosen.map((a) => a.name).join(', ')}`}</>}
          </button>
          {joining && <p className="mt-3 text-[12px] text-white/60">{chosen.length === 1 ? `${chosen[0].name} is` : 'They\'re'} reading the numbers and the last 24 hours. A few seconds.</p>}
          <div className="mt-3"><button onClick={testVoices} disabled={testing || !agents.length} className="text-[12px] text-white/70 hover:text-white inline-flex items-center gap-1.5 underline-offset-2 hover:underline disabled:opacity-50"><Volume2 size={13} /> {testing ? 'Speaking…' : 'Test voices first'}</button></div>
          {!CAN_MIC && <p className="mt-3 text-[11.5px] text-white/50">This browser can't use the microphone here, so you'll type.</p>}
        </div>

        {past.filter((c) => c.status === 'live').map((c) => (
          <div key={c._id} className="mt-4 glass-card px-4 py-3 flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[#12B76A] animate-pulse flex-shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[#101828] truncate">Call in progress{c.members?.length && c.members.length < agents.length ? ` · ${c.members.map((k) => who(k).name).join(', ')}` : ' · the whole team'}</span>
              <span className="block text-[11.5px] text-[#667085]">Started {new Date(c.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', hour: '2-digit', minute: '2-digit' })} · {c.questions} question{c.questions === 1 ? '' : 's'} · {c.started} action{c.started === 1 ? '' : 's'}</span>
            </span>
            <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-60" style={{ background: '#12B76A' }} disabled={joining} onClick={() => rejoin(c._id)}><Phone size={14} /> Rejoin</button>
          </div>
        ))}
        <div className="mt-6">
          <h2 className="text-[14px] font-semibold text-[#101828] mb-2">Past calls</h2>
          {past.length ? (
            <div className="glass-card divide-y divide-[#F2F4F7]">
              {past.map((c) => (
                <button key={c._id} className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-[#F9FAFB]" onClick={() => (c.status === 'live' ? rejoin(c._id) : openPast(c._id))}>
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: c.status === 'live' ? '#ECFDF3' : '#F2F4F7', color: c.status === 'live' ? '#067647' : '#475467' }}><Users size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-[#101828] truncate">{c.status === 'live' ? 'In progress' : c.headline || 'Standup call'}</span>
                    <span className="block text-[11.5px] text-[#667085]">{new Date(c.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {c.questions} question{c.questions === 1 ? '' : 's'} · {c.started} action{c.started === 1 ? '' : 's'}</span>
                  </span>
                  {c.status !== 'live' && (
                    <span role="button" tabIndex={0} title="Continue this meeting" onClick={(e) => { e.stopPropagation(); if (!joining) resume(c._id); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); resume(c._id); } }}
                      className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-white inline-flex items-center gap-1 flex-shrink-0 hover:brightness-110" style={{ background: '#12B76A' }}><Phone size={11} /> Continue</span>
                  )}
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
              <span className="flex items-center gap-2">
                <button className="rounded-full px-3 py-1 text-[12px] font-semibold text-white inline-flex items-center gap-1 disabled:opacity-60 hover:brightness-110" style={{ background: '#12B76A' }} disabled={joining} onClick={() => resume(review._id)}><Phone size={12} /> Continue this meeting</button>
                <button className="btn-ghost p-1 rounded-lg" onClick={() => setReview(null)}><X size={15} /></button>
              </span>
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
              <span className="text-[13px] font-semibold text-white truncate">{title}</span>
              <span className="text-[12px] text-white/50 tabular-nums">{elapsed(call.createdAt, live ? now : new Date(call.endedAt || now))}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {live && call.chair && (
                <button onClick={() => { unlockSpeech(); setAutoRun((v) => !v); }} title={autoRun ? 'Pause: the chair waits for you' : 'Let the chair run the meeting'}
                  className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold inline-flex items-center gap-1.5 text-white" style={{ background: autoRun ? 'rgba(18,183,106,.22)' : 'rgba(255,255,255,.1)', border: `1px solid ${autoRun ? '#12B76A' : 'rgba(255,255,255,.2)'}` }}>
                  {autoRun ? <><span className="w-1.5 h-1.5 rounded-full bg-[#12B76A] animate-pulse" />{who(call.chair).name} is running it · Pause</> : <><Users size={12} />Let {who(call.chair).name} run it</>}
                </button>
              )}
              {live && crew.length < agents.length && (
                <span className="relative">
                  <button onClick={() => setAddOpen((v) => !v)} disabled={adding} title="Bring someone into the call"
                    className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold inline-flex items-center gap-1.5 text-white disabled:opacity-60" style={{ background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.2)' }}>
                    {adding ? <Spinner size={12} /> : <UserPlus size={12} />} Add
                  </button>
                  {addOpen && (
                    <span className="absolute right-0 top-full mt-1.5 z-20 w-52 rounded-xl p-1.5 shadow-xl" style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,.12)' }}>
                      {agents.filter((a) => !crew.some((x) => x.key === a.key)).map((a) => (
                        <button key={a.key} onClick={() => addAgent(a.key)} className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/10">
                          <Avatar a={a} size={24} />
                          <span className="min-w-0"><span className="block text-[12.5px] font-semibold text-white leading-tight">{a.name}</span><span className="block text-[10.5px] text-white/50 truncate">{a.role}</span></span>
                        </button>
                      ))}
                    </span>
                  )}
                </span>
              )}
              {(speaking || queue.current.length > 0) && <button className="rounded-lg px-2 py-1 text-[11.5px] text-white/80 hover:bg-white/10 inline-flex items-center gap-1" onClick={skip} title="Skip to the end"><SkipForward size={13} /> Skip</button>}
              <button className="rounded-lg px-2 py-1 text-[11.5px] text-white/80 hover:bg-white/10 inline-flex items-center gap-1 disabled:opacity-50" onClick={testVoices} disabled={testing} title="Play a test line"><Volume2 size={13} /> {testing ? 'Speaking…' : 'Test voices'}</button>
              <button className="rounded-lg p-1.5 text-white/80 hover:bg-white/10" onClick={() => { if (voiceOn) stopVoice(); else unlockSpeech(); setVoiceOn((v) => !v); }} title={voiceOn ? 'Mute the team' : 'Hear the team'}>{voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
            </div>
          </div>

          <div className={`grid gap-2.5 sm:gap-3 ${crew.length + 1 === 2 || crew.length + 1 === 4 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
            <Tile me a={ME} level={level} speaking={listening || speaking === 'you'} thinking={transcribing}
              onClick={() => live && CAN_MIC && !((thinking && !listening) || transcribing) && toggleMic()} />
            {crew.map((a) => (
              <Tile key={a.key} a={a} speaking={speaking === a.key} thinking={thinkers.includes(a.key)} addressed={to === a.key}
                onClick={() => live && crew.length > 1 && setTo((t) => (t === a.key ? 'team' : a.key))} />
            ))}
          </div>

          {voiceIssue && (
            <div className="mt-3 rounded-xl px-4 py-2.5 flex items-center gap-3 text-[12.5px]" style={{ background: 'rgba(217,45,32,.15)', border: '1px solid rgba(240,68,56,.4)' }}>
              <VolumeX size={15} className="text-[#FDA29B] flex-shrink-0" />
              <span className="text-white/85 flex-1">The team's voices aren't playing. Captions keep going. Tap <b>Test voices</b> and check the computer's volume and output.</span>
              <button onClick={() => setVoiceIssue(false)} className="text-white/60 hover:text-white"><X size={14} /></button>
            </div>
          )}

          {/* Captions */}
          <div className="mt-3 min-h-[64px] rounded-xl px-4 py-3 flex items-center" style={{ background: 'rgba(255,255,255,.05)' }}>
            {listening ? (
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="text-[14px] text-white">
                  <span className="flex items-center gap-3">
                    <span className="text-[#12B76A] font-semibold">Recording{to !== 'team' ? ` for ${who(to).name}` : ''}</span>
                    <span className="tabular-nums text-white/60 text-[12.5px]">{recRef.current ? elapsed(recRef.current.startedAt, now) : ''}</span>
                    <span className="flex items-end gap-[3px] h-5">{[0.5, 0.8, 1, 0.8, 0.5, 0.7, 0.9].map((m, i) => <span key={i} className="w-[3px] rounded-sm bg-[#12B76A] transition-all duration-75" style={{ height: `${Math.max(12, Math.min(100, level * 100 * m))}%` }} />)}</span>
                  </span>
                  <span className="block mt-1 text-[11.5px] text-white/45">{level > 0.05 ? 'I can hear you. ' : 'Speak now. '}Tap the mic again (or press space) to send.</span>
                </div>
                <button onClick={cancelMic} className="flex-shrink-0 rounded-lg px-2 py-1 text-[11.5px] text-white/70 hover:bg-white/10 inline-flex items-center gap-1"><X size={12} /> Cancel</button>
              </div>
            )
              : caption ? <p className="text-[14px] text-white leading-snug"><span className="font-semibold mr-1.5" style={{ color: who(caption.agent).color }}>{who(caption.agent).name}:</span>{caption.text}</p>
                : transcribing ? <p className="text-[13px] text-white/60 inline-flex items-center gap-2"><Dots color="rgba(255,255,255,.6)" /> Getting what you said…</p>
                : thinking ? <p className="text-[13px] text-white/60 inline-flex items-center gap-2"><Dots color="rgba(255,255,255,.6)" /> {to === 'team' ? 'The team is thinking' : `${who(to).name} is thinking`}</p>
                : nextBusy ? <p className="text-[13px] text-white/60 inline-flex items-center gap-2"><Dots color="rgba(255,255,255,.6)" /> {who(call.chair || 'bayo').name} is moving the meeting on…</p>
                  : live ? <p className="text-[13px] text-white/50">{autoRun ? `${who(call.chair || 'bayo').name} is running the meeting. Tap the mic (or space) to cut in.` : CAN_MIC ? 'Tap the mic or press the space bar and ask anything.' : 'Type a question below.'} {to === 'team' ? 'Tap a tile to ask one person.' : `Asking ${who(to).name}. Tap their tile again for everyone.`}</p>
                    : <p className="text-[13px] text-white/70">Call ended{call.headline ? `: ${call.headline}` : ''}</p>}
          </div>

          {/* Controls */}
          {live ? (
            <div className="mt-3 flex items-center gap-2">
              <button onClick={toggleMic} disabled={(thinking && !listening) || transcribing} title={listening ? 'Send what you said' : 'Talk (space bar)'}
                className="relative w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white disabled:opacity-50 transition"
                style={{ background: listening ? '#12B76A' : 'rgba(255,255,255,.12)' }}>
                {listening && <span className="absolute inset-0 rounded-full call-ring" style={{ '--c': '#12B76A' }} />}
                <span className="relative">{!CAN_MIC ? <MicOff size={20} /> : transcribing ? <Spinner size={16} /> : listening ? <Send size={18} /> : <Mic size={20} />}</span>
              </button>
              <div className="flex-1 min-w-0 flex items-center rounded-full pl-4 pr-1 h-12" style={{ background: 'rgba(255,255,255,.08)' }}>
                <input className="flex-1 min-w-0 bg-transparent text-[13.5px] text-white placeholder:text-white/40 outline-none" value={draft} onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') send(draft); }}
                  placeholder={to === 'team' ? 'Ask the team anything…' : `Ask ${who(to).name}…`} />
                <button className="h-10 px-3 mr-1 rounded-full flex items-center gap-1.5 text-[12px] font-semibold text-white disabled:opacity-40 hover:brightness-110" style={{ background: '#B42318' }} disabled={thinking} onClick={() => debate(draft)} title={draft.trim() ? 'Make them argue this out' : 'Make them argue out the fastest way to paying estates'}><Swords size={14} /> <span className="hidden sm:inline">Debate it</span></button>
                <button className="w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-40" style={{ background: '#059669' }} disabled={!draft.trim() || thinking} onClick={() => send(draft)}>{thinking ? <Spinner size={14} /> : <Send size={15} />}</button>
              </div>
              <button onClick={leave} disabled={ending} title="Leave: the call stays open and you can rejoin" className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white bg-white/10 hover:bg-white/15 disabled:opacity-60">
                <LogOut size={18} />
              </button>
              <button onClick={() => end()} disabled={ending} title="End the call" className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white disabled:opacity-60" style={{ background: '#D92D20' }}>
                {ending ? <Spinner size={16} /> : <PhoneOff size={19} />}
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white bg-white/10 hover:bg-white/15 inline-flex items-center gap-1.5" onClick={() => navigate('/team')}><ArrowLeft size={14} /> Back to the AI team</button>
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-60" style={{ background: '#12B76A' }} disabled={joining || ending} onClick={() => resume(call._id)}>{joining ? <Spinner size={14} /> : <Phone size={14} />} Continue this meeting</button>
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-white bg-white/10 hover:bg-white/15 inline-flex items-center gap-1.5 disabled:opacity-60" disabled={joining} onClick={() => { const m = call.members; setCall(null); join(true, m); }}>New call</button>
            </div>
          )}
          {live && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 justify-center">
              {prompts.debate.map((q) => (
                <button key={q} disabled={thinking} onClick={() => debate(q)} className="rounded-full px-3 py-1 text-[11.5px] text-[#FDA29B] hover:text-white disabled:opacity-40 inline-flex items-center gap-1" style={{ border: '1px solid rgba(240,68,56,.35)' }}><Swords size={11} /> {q}</button>
              ))}
              {prompts.ask.map((q) => (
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
              <button className="tab flex-1 inline-flex items-center justify-center gap-1.5" style={panel === 'actions' ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined} onClick={() => setPanel('actions')}><ListChecks size={13} /> Decisions & tasks{waiting + logged + decisions.length ? ` · ${waiting + logged + decisions.length}` : ''}</button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {panel === 'transcript' ? (
              <>
                {!!call.agenda?.length && (
                  <div className="mb-3 rounded-xl p-2.5" style={{ background: '#F9FAFB', border: '1px solid #EAECF0' }}>
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#667085] mb-1">Agenda · {who(call.chair || 'bayo').name} chairs</p>
                    {call.agenda.map((x, i) => {
                      const current = !x.done && call.agenda.findIndex((y) => !y.done) === i;
                      return (
                        <p key={x._id || i} className={`text-[11.5px] flex gap-1.5 py-0.5 ${x.done ? 'text-[#98A2B3] line-through' : current ? 'text-[#101828] font-semibold' : 'text-[#475467]'}`}>
                          <span className="flex-shrink-0">{x.done ? '✓' : current ? '▶' : `${i + 1}.`}</span>
                          <span>{x.title} <span className="font-normal no-underline" style={{ color: who(x.owner).color }}>· {who(x.owner).name}</span></span>
                        </p>
                      );
                    })}
                  </div>
                )}
                <Transcript lines={shown} who={who} endRef={endRef} />
                {thinking && <div className="mt-2 flex items-center gap-2 text-[12px] text-[#98A2B3]"><Dots color="#98A2B3" /> thinking</div>}
              </>
            ) : (
              <div className="space-y-2">
                {decisions.map((d) => (
                  <div key={d._id} className="rounded-xl p-3" style={{ background: '#ECFDF3', border: '1px solid #ABEFC6' }}>
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#067647] inline-flex items-center gap-1"><Gavel size={11} /> Decision</p>
                    <p className="mt-0.5 text-[12.5px] font-semibold text-[#101828]">{d.summary}</p>
                    {d.why && <p className="mt-0.5 text-[11.5px] text-[#475467]">{d.why}</p>}
                    <p className="mt-1 text-[11px] text-[#067647]">{[d.owner && who(d.owner).name, d.metric, d.deadline && `by ${d.deadline}`].filter(Boolean).join(' · ')}</p>
                  </div>
                ))}
                {proposals.length ? proposals.map((p) => <Proposal key={p._id} p={p} who={who} busy={deciding === p._id} onDecide={decide} />)
                  : <p className="py-8 text-center text-[12.5px] text-[#667085]">No tasks yet. Anything you agree with the team is logged here straight away.</p>}
                {logged > 0 && <p className="pt-1 text-[11px] text-[#98A2B3]">Logged tasks are in each agent's Tasks list. {who(call?.chair || 'bayo').name} tells you (and emails you) when they're all done.</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
