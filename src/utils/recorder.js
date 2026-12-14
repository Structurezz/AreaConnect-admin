// Records the microphone as a 16 kHz mono WAV, with a live level (0–1) for
// a meter. Works in every modern browser (Chrome, Safari, Firefox, Edge,
// Brave), unlike the browser speech service: the server transcribes it.

export const canRecord = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);

export async function startRecording({ onLevel } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  if (ctx.state === 'suspended') await ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = [];
  let peak = 0;
  node.onaudioprocess = (e) => {
    const data = e.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(data));
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    peak = Math.max(peak, rms);
    onLevel?.(Math.min(1, rms * 6));
  };
  source.connect(node);
  node.connect(ctx.destination); // some browsers only process when connected
  const startedAt = Date.now();

  const close = () => {
    node.onaudioprocess = null;
    try { source.disconnect(); node.disconnect(); } catch { /* already */ }
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  };

  return {
    startedAt,
    cancel: close,
    // → { blob, seconds, silent }
    stop() {
      close();
      const seconds = (Date.now() - startedAt) / 1000;
      const wav = toWav(chunks, ctx.sampleRate, 16000);
      return { blob: new Blob([wav], { type: 'audio/wav' }), seconds, silent: peak < 0.01 };
    },
  };
}

function toWav(chunks, fromRate, toRate) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(total);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  // Downsample by averaging (good enough for speech).
  const ratio = fromRate / toRate;
  const len = Math.floor(all.length / ratio);
  const pcm = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const start = Math.floor(i * ratio), end = Math.min(all.length, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = start; j < end; j++) s += all[j];
    const v = Math.max(-1, Math.min(1, s / Math.max(1, end - start)));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (off, t) => { for (let i = 0; i < t.length; i++) v.setUint8(off + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, toRate, true); v.setUint32(28, toRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return buf;
}
