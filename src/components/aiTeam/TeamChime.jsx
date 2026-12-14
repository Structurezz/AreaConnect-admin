import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useSocket } from '../../context/SocketContext';

// Anywhere in the admin: a chime when an agent finishes agreed work (and
// they say "I'm done"), and a bigger one when everything from a meeting is
// finished. Browsers only play sound after you've clicked on the page once.
let ctx = null;
function chime(notes) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    notes.forEach(([freq, at], i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + at;
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 1.1 : 0.5));
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.2);
    });
  } catch { /* no audio here */ }
}
function say(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

export default function TeamChime() {
  const { subscribe } = useSocket() || {};
  const seen = useRef(new Set());
  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe('team:event', (ev) => {
      const id = `${ev.type}:${ev.task || ev.call || ''}`;
      if (seen.current.has(id)) return;
      if (ev.type === 'agent-done') {
        seen.current.add(id);
        chime(ev.ok ? [[784, 0], [1047, 0.14]] : [[440, 0], [349, 0.16]]);
        toast(ev.text.replace(/^Bayo, /, `${ev.name}: `), { icon: ev.ok ? '✅' : '⚠️', duration: 7000 });
        if (ev.ok) say(`${ev.name} here. I'm done.`);
      } else if (ev.type === 'call-tasks-done') {
        seen.current.add(id);
        chime([[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45]]);
        toast.success(ev.text, { duration: 12000 });
        say('Michael, everything from your meeting is done.');
      }
    });
  }, [subscribe]);
  return null;
}
