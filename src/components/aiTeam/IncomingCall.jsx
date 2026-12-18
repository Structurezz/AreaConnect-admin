import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Phone, PhoneOff } from 'lucide-react';
import { aiTeamAPI } from '../../api';
import { useSocket } from '../../context/SocketContext';

// Anywhere in the admin: an AI team agent ringing Michael (server team call
// ring()). Shown until he answers or declines; the server ends unanswered
// rings on its own. Polls every 20 s and reacts to the 'ring' team event.

const nameOf = (k) => (k ? k[0].toUpperCase() + k.slice(1) : 'The team');

// A soft two-tone ring (the browser may block sound until the page has been clicked).
function useRingTone(on) {
  useEffect(() => {
    if (!on) return undefined;
    let ctx = null;
    const beep = () => {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        [[880, 0], [660, 0.22], [880, 0.6], [660, 0.82]].forEach(([f, t]) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
          g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2);
          o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.21);
        });
      } catch { /* no audio */ }
    };
    beep();
    const t = setInterval(beep, 4000);
    return () => { clearInterval(t); ctx?.close().catch(() => {}); };
  }, [on]);
}

export default function IncomingCall() {
  const [ring, setRing] = useState(null);
  const [busy, setBusy] = useState(false);
  const dismissed = useRef(new Set());
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { subscribe } = useSocket() || {};
  const onCallPage = pathname.startsWith('/team/call');

  useEffect(() => {
    let live = true;
    const check = () => aiTeamAPI.ringing()
      .then(({ data }) => { if (live) setRing(data.call && !dismissed.current.has(data.call._id) ? data.call : null); })
      .catch(() => {});
    check();
    const t = setInterval(check, 20_000);
    return () => { live = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe('team:event', (ev) => {
      if (ev?.type !== 'ring' || !ev.call?._id || dismissed.current.has(ev.call._id)) return;
      setRing({ ...ev.call, calledBy: ev.call.calledBy || ev.agent, reason: ev.call.reason || ev.reason, urgent: ev.call.urgent ?? ev.urgent });
    });
  }, [subscribe]);

  const show = Boolean(ring) && !onCallPage;
  useRingTone(show);
  if (!show) return null;

  const answer = async () => {
    setBusy(true);
    try { await aiTeamAPI.answerCall(ring._id); } catch { /* join anyway */ }
    dismissed.current.add(ring._id);
    const id = ring._id;
    setRing(null); setBusy(false);
    navigate(`/team/call?join=${id}`);
  };
  const decline = async () => {
    setBusy(true);
    dismissed.current.add(ring._id);
    const id = ring._id;
    setRing(null);
    await aiTeamAPI.declineCall(id).catch(() => {});
    setBusy(false);
  };

  const name = nameOf(ring.calledBy);
  return (
    <div className="fixed z-[100] bottom-4 right-4 left-4 sm:left-auto sm:w-[340px] rounded-2xl p-4 text-white shadow-2xl" style={{ background: '#0b1220', border: '1px solid rgba(255,255,255,.1)' }} role="alertdialog" aria-label={`${name} is calling`}>
      <div className="flex items-start gap-3">
        <span className="relative w-11 h-11 flex-shrink-0">
          <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(18,183,106,.4)' }} />
          <span className="relative w-11 h-11 rounded-full flex items-center justify-center font-bold text-[18px]" style={{ background: '#12B76A' }}>{name[0]}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">
            {name} is calling you
            {ring.urgent && <span className="ml-1.5 rounded-full px-1.5 py-px text-[9.5px] font-bold uppercase align-middle" style={{ background: '#D92D20' }}>Urgent</span>}
          </p>
          {(ring.reason || ring.topic) && <p className="mt-0.5 text-[12px] text-white/70 line-clamp-3">{ring.reason || ring.topic}</p>}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button onClick={decline} disabled={busy} className="flex-1 rounded-xl py-2 text-[12.5px] font-semibold bg-white/10 hover:bg-white/15 inline-flex items-center justify-center gap-1.5 disabled:opacity-60"><PhoneOff size={14} /> Decline</button>
        <button onClick={answer} disabled={busy} className="flex-1 rounded-xl py-2 text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-60" style={{ background: '#12B76A' }}><Phone size={14} /> Answer</button>
      </div>
    </div>
  );
}
