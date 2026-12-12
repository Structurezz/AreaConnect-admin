import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw, Plus, Send, XCircle, RotateCcw, Sparkles, Wand2, Save, ExternalLink, ImageOff, Palette, Film, Image as ImageIcon,
  Facebook, Instagram, CalendarClock, MessageCircle, Heart, Share2, AlertTriangle, CheckCircle2, Undo2, Play, Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { socialAPI } from '../api';
import PageHeader from '../components/ui/PageHeader';
import Modal from '../components/ui/Modal';
import Spinner from '../components/ui/Spinner';

// Admin → Social posts. Every picture and Reel is drawn by the landing ad
// studio (area-connector.com/ads.html) on the real app mockups. Drafts are
// prepared about a day ahead; here a super admin reviews them: change the
// design (colours, theme, layout, phone screen, words) with a live preview,
// pick image or Reel, edit the caption (by hand or with AI), choose
// Instagram / Facebook, reject, or post now. History shows what went out.

const FORMAT_LABEL = {
  feature: 'Feature', steps: 'How it works', sector: 'Solution', pricing: 'Pricing',
  tip: 'Tip', fun: 'Fun', article: 'Blog article',
};
const STATUS = {
  planned:  { label: 'Not drawn yet', style: { background: '#F2F4F7', color: '#475467', border: '1px solid #E4E7EC' } },
  draft:    { label: 'Draft',         style: { background: '#F4F3FF', color: '#5925DC', border: '1px solid #D9D6FE' } },
  posting:  { label: 'Posting…',      style: { background: '#FFFAEB', color: '#B54708', border: '1px solid #FEDF89' } },
  posted:   { label: 'Posted',        style: { background: '#ECFDF3', color: '#067647', border: '1px solid #ABEFC6' } },
  failed:   { label: 'Failed',        style: { background: '#FEF3F2', color: '#B42318', border: '1px solid #FECDCA' } },
  rejected: { label: 'Rejected',      style: { background: '#F2F4F7', color: '#475467', border: '1px solid #E4E7EC' } },
};
const SIZE_PX = { feed: [720, 900], square: [720, 720], story: [720, 1280] };
const err = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const drawing = (p) => ['pending', 'rendering'].includes(p?.renderStatus);
const topicLabel = (p) => (p.topic && p.topic !== 'latest' && p.topic !== 'plans' ? ` · ${p.topic.replace(/-/g, ' ')}` : '');

const b64url = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.planned;
  return <span className="badge" style={s.style}>{s.label}</span>;
}

// Rendered files need the auth header, so they're fetched as blobs and
// cached per post + render time.
const blobCache = new Map();
function useBlob(post, kind) {
  const ready = post?._id && post.renderStatus === 'done' && (kind === 'video' ? post.hasVideo : post.hasImage);
  const key = ready ? `${kind}:${post._id}:${post.renderedAt}` : null;
  const [url, setUrl] = useState(key ? blobCache.get(key) : null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!key) { setUrl(null); return undefined; }
    if (blobCache.has(key)) { setUrl(blobCache.get(key)); return undefined; }
    let live = true;
    setFailed(false);
    (kind === 'video' ? socialAPI.video(post._id) : socialAPI.image(post._id))
      .then(({ data }) => { const u = URL.createObjectURL(data); blobCache.set(key, u); if (live) setUrl(u); })
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [key, kind, post?._id]);
  return { url, failed, ready: Boolean(key) };
}

function PostImage({ post, className = '' }) {
  const { url, failed } = useBlob(post, 'image');
  return (
    <div className={`relative w-full overflow-hidden rounded-lg ${className}`} style={{ aspectRatio: post?.spec?.size === 'square' ? '1 / 1' : '4 / 5', background: '#F2F4F7' }}>
      {url && <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
      {!url && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[12px] text-[#667085] text-center px-3">
          {drawing(post) ? <><Loader2 size={20} className="animate-spin text-[#7F56D9]" />{post.postAs === 'video' ? 'Drawing picture and Reel…' : 'Drawing…'}</>
            : post?.renderStatus === 'failed' ? <><AlertTriangle size={20} className="text-[#B42318]" /><span className="text-[#B42318]">Couldn't draw it</span></>
              : failed ? <ImageOff size={22} /> : post?._id ? <Spinner size={20} /> : <><ImageOff size={22} />Not drawn yet</>}
        </div>
      )}
      {post?.postAs === 'video' && (
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 text-white text-[11px] font-semibold px-2 py-0.5"><Film size={11} /> Reel</span>
      )}
    </div>
  );
}

// The ad studio, live and animated, scaled to fit. Edits are sent by
// postMessage so it updates without reloading.
function LivePreview({ studioUrl, spec, width = 320, size = 'feed' }) {
  const ref = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [w, h] = SIZE_PX[size] || SIZE_PX.feed;
  const scale = width / w;
  const src = useMemo(() => `${studioUrl}?social=${b64url(spec)}`, [studioUrl, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const origin = useMemo(() => { try { return new URL(studioUrl).origin; } catch { return '*'; } }, [studioUrl]);
  useEffect(() => {
    if (!loaded) return;
    ref.current?.contentWindow?.postMessage({ type: 'social-spec', spec }, origin);
  }, [spec, loaded, origin]);
  return (
    <div className="relative overflow-hidden rounded-lg" style={{ width, height: h * scale, background: '#F2F4F7' }}>
      {!loaded && <div className="absolute inset-0 flex items-center justify-center"><Spinner size={20} /></div>}
      <iframe ref={ref} title="Live preview" src={src} onLoad={() => setLoaded(true)} scrolling="no"
        style={{ width: w, height: h, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }} />
    </div>
  );
}

function ReelPlayer({ post }) {
  const { url } = useBlob(post, 'video');
  if (!post.hasVideo) return <p className="text-[12px] text-[#667085]">{drawing(post) ? 'The Reel is being recorded — a few minutes.' : 'No Reel yet.'}</p>;
  return url ? <video src={url} controls playsInline className="w-full rounded-lg bg-black" style={{ aspectRatio: '9 / 16' }} /> : <Spinner size={20} />;
}

function Chip({ ok, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium"
      style={ok ? { background: '#ECFDF3', color: '#067647', border: '1px solid #ABEFC6' } : { background: '#FFFAEB', color: '#B54708', border: '1px solid #FEDF89' }}>
      {ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}{children}
    </span>
  );
}

function Section({ title, icon: Icon, children, right }) {
  return (
    <div className="rounded-xl p-4" style={{ background: '#F9FAFB', border: '1px solid #EAECF0' }}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[13px] font-semibold text-[#101828] flex items-center gap-1.5">{Icon && <Icon size={14} className="text-[#7F56D9]" />}{title}</p>
        {right}
      </div>
      {children}
    </div>
  );
}

function ColourField({ label, value, onChange, swatches, allowNone = false }) {
  return (
    <div>
      <label className="field-label">{label}</label>
      <div className="flex flex-wrap items-center gap-1.5">
        {allowNone && (
          <button type="button" onClick={() => onChange('')} title="Theme default"
            className="h-7 px-2 rounded-md text-[11px] font-medium" style={{ border: !value ? '2px solid #101828' : '1px solid #D0D5DD', background: '#fff' }}>Auto</button>
        )}
        {swatches.map((s) => (
          <button key={s.value} type="button" title={s.label} onClick={() => onChange(s.value)}
            className="w-7 h-7 rounded-md" style={{ background: s.value, outline: value?.toLowerCase() === s.value ? '2px solid #101828' : 'none', outlineOffset: 2 }} />
        ))}
        <label className="relative w-7 h-7 rounded-md overflow-hidden cursor-pointer" title="Any colour" style={{ border: '1px solid #D0D5DD', background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}>
          <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={value || '#10b981'} onChange={(e) => onChange(e.target.value)} />
        </label>
        <input className="input-field !w-[92px] !py-1 text-[12px] font-mono" value={value || ''} placeholder="#hex"
          onChange={(e) => { const v = e.target.value.trim(); if (!v || /^#[0-9a-f]{0,6}$/i.test(v)) onChange(v); }} />
      </div>
    </div>
  );
}

// ── Design panel ────────────────────────────────────────────────────
// `spec` is what's on screen; edits go into `design` (only changed fields),
// which the server applies on top of the post's default design.
function DesignPanel({ options, spec, setField }) {
  const isPhone = ['phone', 'tip'].includes(spec.kind);
  const head = spec.head || ['', ''];
  const points = [...(spec.points || []), '', '', '', ''].slice(0, 4);
  return (
    <div className="space-y-4">
      <ColourField label="Accent colour" value={spec.accent} onChange={(v) => setField('accent', v)} swatches={options.swatches || []} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label">Background</label>
          <div className="tabs w-full">
            {options.themes?.map((t) => (
              <button key={t.key} type="button" className="tab flex-1 text-center"
                style={!spec.bg && spec.theme === t.key ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined}
                onClick={() => { setField('theme', t.key); setField('bg', ''); }}>{t.label}</button>
            ))}
          </div>
        </div>
        {spec.kind !== 'article' && (
          <div>
            <label className="field-label">Shape</label>
            <select className="input-field text-[13px]" value={spec.size || 'feed'} onChange={(e) => setField('size', e.target.value)}>
              {options.sizes?.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
        )}
      </div>
      <ColourField label="Custom background colour (optional)" value={spec.bg} onChange={(v) => setField('bg', v)}
        swatches={[{ label: 'Navy', value: '#0b1626' }, { label: 'Ink', value: '#020617' }, { label: 'Deep green', value: '#04241a' }, { label: 'Plum', value: '#2e1065' }, { label: 'Cream', value: '#fdf8ee' }, { label: 'White', value: '#ffffff' }]} allowNone />

      {isPhone && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label">Layout</label>
            <select className="input-field text-[13px]" value={spec.layout || 'split'} onChange={(e) => setField('layout', e.target.value)}>
              {options.layouts?.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Phone screen</label>
            <select className="input-field text-[13px]" value={(spec.phone || []).join(':')} onChange={(e) => setField('phone', e.target.value.split(':'))}>
              {options.phones?.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
        </div>
      )}

      {spec.kind !== 'fun' && spec.kind !== 'article' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="field-label">Headline</label><input className="input-field text-[13px]" value={head[0] || ''} maxLength={60} onChange={(e) => setField('head', [e.target.value, head[1] || ''])} /></div>
            <div><label className="field-label">Headline, 2nd line (accent)</label><input className="input-field text-[13px]" value={head[1] || ''} maxLength={60} onChange={(e) => setField('head', [head[0] || '', e.target.value])} /></div>
          </div>
          {spec.kind !== 'pricing' && (
            <div><label className="field-label">Sub-heading</label><input className="input-field text-[13px]" value={spec.sub || ''} maxLength={160} onChange={(e) => setField('sub', e.target.value)} /></div>
          )}
          {isPhone && (
            <div>
              <label className="field-label">Points (up to 4, short)</label>
              <div className="grid gap-2 sm:grid-cols-2">
                {points.map((pt, i) => (
                  <input key={i} className="input-field text-[13px]" value={pt} maxLength={48} placeholder={`Point ${i + 1}`}
                    onChange={(e) => { const next = [...points]; next[i] = e.target.value; setField('points', next.filter((x, j) => x || j < i)); }} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="field-label">Label (top right)</label><input className="input-field text-[13px]" value={spec.tag || ''} maxLength={40} onChange={(e) => setField('tag', e.target.value)} /></div>
        <div><label className="field-label">Button</label><input className="input-field text-[13px]" value={spec.cta || ''} maxLength={40} placeholder="Start your free trial" onChange={(e) => setField('cta', e.target.value)} /></div>
        <div><label className="field-label">Greeting</label><input className="input-field text-[13px]" value={spec.greeting || ''} maxLength={40} placeholder="e.g. Merry Christmas" onChange={(e) => setField('greeting', e.target.value)} /></div>
      </div>
      <label className="flex items-center gap-2 text-[12px] text-[#475467]">
        <input type="checkbox" checked={Boolean(spec.festive)} onChange={(e) => setField('festive', e.target.checked)} /> Festive snowflakes
      </label>
    </div>
  );
}

// ── Editor ──────────────────────────────────────────────────────────
function Editor({ post, options, onChange, onClose }) {
  const [caption, setCaption] = useState(post.caption || '');
  const [busy, setBusy] = useState('');
  const [instruction, setInstruction] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [design, setDesign] = useState({});
  const [view, setView] = useState('live');
  const [format, setFormat] = useState(post.format);
  const [topic, setTopic] = useState('');

  useEffect(() => { setCaption(post.caption || ''); }, [post.caption]);
  useEffect(() => { setDesign({}); }, [post.renderedAt, post.spec]);

  // Poll while the server draws it.
  useEffect(() => {
    if (!drawing(post)) return undefined;
    const t = setInterval(() => socialAPI.get(post._id).then(({ data }) => { if (!drawing(data.post)) onChange(data.post); }).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [post._id, post.renderStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const editable = ['draft', 'rejected', 'failed'].includes(post.status);
  const canEditCaption = editable || (post.status === 'posted' && post.postId);
  const dirty = caption.trim() !== (post.caption || '').trim();
  const designDirty = Object.keys(design).length > 0;
  const spec = useMemo(() => {
    const s = { ...(post.spec || {}), ...design };
    if (design.bg === '') delete s.bg;
    return s;
  }, [post.spec, design]);
  const setField = (k, v) => setDesign((d) => ({ ...d, [k]: v }));
  const topics = options.topics?.[format] || [];

  const run = async (label, fn, okMsg) => {
    setBusy(label);
    try {
      const { data } = await fn();
      if (data.post) onChange(data.post);
      if (okMsg) toast.success(okMsg);
      return data;
    } catch (e) {
      if (e?.response?.data?.post) onChange(e.response.data.post);
      toast.error(err(e));
      return null;
    } finally {
      setBusy('');
    }
  };

  const applyDesign = () => {
    const d = { ...design };
    if (d.bg === '') d.bg = null;
    return run('design', () => socialAPI.redraw(post._id, { design: d }), 'Saved — drawing the new design');
  };
  const ask = async (preset) => {
    const data = await run('ai', () => socialAPI.ai(post._id, { preset, instruction, caption }));
    if (data?.captions) setSuggestions(data.captions);
  };
  const togglePlatform = (p) => {
    const next = post.platforms.includes(p) ? post.platforms.filter((x) => x !== p) : [...post.platforms, p];
    if (!next.length) return toast.error('Pick at least one');
    return run('platforms', () => socialAPI.platforms(post._id, next));
  };
  const available = [...(options.instagramEnabled ? ['instagram'] : []), ...(options.facebookConfigured ? ['facebook'] : [])];

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr] max-h-[80vh] overflow-y-auto p-6">
      {/* Left: preview */}
      <div className="space-y-3">
        <div className="tabs w-full">
          {[['live', 'Live design'], ['image', 'Picture'], ['reel', 'Reel']].map(([k, l]) => (
            <button key={k} type="button" className="tab flex-1 text-center" onClick={() => setView(k)}
              style={view === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined}>{l}</button>
          ))}
        </div>
        {view === 'live' && (post.spec
          ? <LivePreview studioUrl={options.studioUrl} spec={spec} width={320} size={spec.size} />
          : <PostImage post={post} />)}
        {view === 'image' && <PostImage post={post} />}
        {view === 'reel' && <ReelPlayer post={post} />}
        {view === 'live' && designDirty && <p className="text-[11px] text-[#B54708]">Preview only — press “Save design” to redraw the post.</p>}

        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#475467]">
          <StatusBadge status={post.status} />
          <span className="badge">{FORMAT_LABEL[post.format] || post.format}</span>
          {drawing(post) && <span className="badge inline-flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> Drawing</span>}
        </div>
        {post.scheduledFor && <p className="text-[12px] text-[#475467] flex items-center gap-1.5"><CalendarClock size={13} /> {when(post.scheduledFor)} (Lagos)</p>}
        {post.renderStatus === 'failed' && (
          <div className="text-[12px] rounded-lg p-2.5" style={{ background: '#FEF3F2', color: '#B42318' }}>
            Drawing failed: {post.renderError}
            {editable && (
              <button type="button" className="btn-outline mt-2 text-[12px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50" disabled={!!busy}
                onClick={() => run('retry', () => socialAPI.redraw(post._id, {}), 'Drawing it again')}>
                {busy === 'retry' ? <Spinner size={12} /> : <RefreshCw size={12} />} Try again
              </button>
            )}
          </div>
        )}
        {post.error && <p className="text-[12px] rounded-lg p-2.5" style={{ background: '#FEF3F2', color: '#B42318' }}>{post.error}</p>}
        {post.instagram?.status === 'failed' && <p className="text-[12px] rounded-lg p-2.5" style={{ background: '#FEF3F2', color: '#B42318' }}>Instagram: {post.instagram.error}</p>}
        <div className="flex flex-wrap gap-2">
          {post.instagram?.postUrl && <a className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1" href={post.instagram.postUrl} target="_blank" rel="noreferrer"><Instagram size={13} /> View <ExternalLink size={11} /></a>}
          {post.postUrl && <a className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1" href={post.postUrl} target="_blank" rel="noreferrer"><Facebook size={13} /> View <ExternalLink size={11} /></a>}
          {post.previewUrl && <a className="btn-ghost text-[12px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1" href={post.previewUrl} target="_blank" rel="noreferrer">Open in studio <ExternalLink size={11} /></a>}
        </div>
      </div>

      {/* Right: controls */}
      <div className="space-y-4 min-w-0">
        {editable && (
          <Section title="Post as" icon={Film}>
            <div className="flex flex-wrap gap-2">
              {[['image', ImageIcon, 'Picture', '1080×1350 image post'], ['video', Film, 'Reel', '12-second video of the animated screen']].map(([k, Icon, l, hint]) => (
                <button key={k} type="button" disabled={!!busy || post.postAs === k}
                  onClick={() => run('postAs', () => socialAPI.redraw(post._id, { postAs: k }), k === 'video' ? 'Recording the Reel — a few minutes' : 'Switched to a picture')}
                  className="flex-1 min-w-[160px] text-left rounded-lg px-3 py-2.5 disabled:cursor-default"
                  style={post.postAs === k ? { border: '2px solid #7F56D9', background: '#F9F5FF' } : { border: '1px solid #D0D5DD', background: '#fff' }}>
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#101828]"><Icon size={14} /> {l}</span>
                  <span className="block text-[11px] text-[#667085] mt-0.5">{hint}</span>
                </button>
              ))}
            </div>
          </Section>
        )}

        {editable && post.spec && (
          <Section title="Design" icon={Palette}
            right={(
              <div className="flex gap-1.5">
                {designDirty && <button type="button" className="btn-ghost text-[12px] px-2 py-1 rounded-lg inline-flex items-center gap-1" onClick={() => setDesign({})}><Undo2 size={12} /> Undo</button>}
                {post.design && Object.keys(post.design).length > 0 && !designDirty && (
                  <button type="button" className="btn-ghost text-[12px] px-2 py-1 rounded-lg" disabled={!!busy} onClick={() => run('design', () => socialAPI.redraw(post._id, { resetDesign: true }), 'Back to the default design')}>Reset to default</button>
                )}
              </div>
            )}>
            <DesignPanel options={options} spec={spec} setField={setField} />
            <button type="button" className="btn-primary text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 mt-4 disabled:opacity-50" disabled={!designDirty || !!busy} onClick={applyDesign}>
              {busy === 'design' ? <Spinner size={14} /> : <Save size={14} />} Save design
            </button>
          </Section>
        )}

        {/* Caption */}
        <Section title="Caption" icon={MessageCircle} right={<span className="text-[11px] text-[#98A2B3]">{caption.length} / 2200{post.captionEdited ? ' · edited' : ''}</span>}>
          <textarea className="input-field font-[inherit] text-[13px] leading-relaxed" rows={11} value={caption} onChange={(e) => setCaption(e.target.value)} disabled={!canEditCaption} />
          <p className="text-[11px] text-[#667085] mt-1">On Instagram, links are swapped for “link in bio” and Instagram hashtags are added automatically.{post.status === 'posted' && post.postId ? ' Saving changes the caption on Facebook; Instagram captions can’t be changed after posting.' : ''}</p>
          {canEditCaption && (
            <div className="flex gap-2 mt-2">
              <button className="btn-primary text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50" disabled={!dirty || !!busy}
                onClick={() => run('save', () => socialAPI.caption(post._id, caption.trim()), 'Caption saved')}>
                {busy === 'save' ? <Spinner size={14} /> : <Save size={14} />} Save caption
              </button>
              {dirty && <button className="btn-ghost text-[13px] px-3 py-1.5 rounded-lg" onClick={() => setCaption(post.caption || '')}>Undo</button>}
            </div>
          )}
          {editable && (
            <div className="mt-4 pt-4" style={{ borderTop: '1px solid #EAECF0' }}>
              <p className="text-[12px] font-semibold text-[#344054] flex items-center gap-1.5 mb-2"><Sparkles size={13} className="text-[#7F56D9]" /> Rewrite with AI</p>
              {!options.aiConfigured ? <p className="text-[12px] text-[#667085]">Set GEMINI_API_KEY on the server to use this.</p> : (
                <>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {options.presets?.map((p) => <button key={p.key} className="btn-outline text-[12px] px-2.5 py-1 rounded-full disabled:opacity-50" disabled={!!busy} onClick={() => ask(p.key)}>{p.label}</button>)}
                  </div>
                  <div className="flex gap-2">
                    <input className="input-field text-[13px]" placeholder="Or say what you want, e.g. mention Lekki estates" value={instruction} onChange={(e) => setInstruction(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && instruction.trim() && ask()} />
                    <button className="btn-primary text-[13px] px-3 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50" disabled={!instruction.trim() || !!busy} onClick={() => ask()}>
                      {busy === 'ai' ? <Spinner size={14} /> : <Wand2 size={14} />} Go
                    </button>
                  </div>
                  {suggestions.map((s, i) => (
                    <div key={i} className="mt-3 rounded-lg p-3 bg-white" style={{ border: '1px solid #EAECF0' }}>
                      <p className="text-[12.5px] whitespace-pre-wrap text-[#344054] leading-relaxed">{s}</p>
                      <button className="btn-outline text-[12px] px-2.5 py-1 rounded-lg mt-2" onClick={() => { setCaption(s); setSuggestions([]); }}>Use this</button>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </Section>

        {editable && (
          <Section title="Change the topic" icon={RefreshCw}>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="field-label">Type of post</label>
                <select className="input-field text-[13px]" value={format} onChange={(e) => { setFormat(e.target.value); setTopic(''); }}>
                  {options.formats?.map((f) => <option key={f} value={f}>{FORMAT_LABEL[f] || f}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Topic</label>
                <select className="input-field text-[13px]" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!topics.length}>
                  <option value="">{topics.length ? (['tip', 'fun'].includes(format) ? 'New idea' : 'Automatic') : 'Latest'}</option>
                  {topics.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-[#667085] mt-2">New words and caption; your colour and layout choices are kept.</p>
            <button className="btn-outline text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 mt-2 disabled:opacity-50" disabled={!!busy}
              onClick={() => run('topic', () => socialAPI.redraw(post._id, { format, topic: topic || undefined, keepWords: false }), 'Redrawing')}>
              {busy === 'topic' ? <Spinner size={14} /> : <RefreshCw size={14} />} Redraw with this
            </button>
          </Section>
        )}

        {/* Where + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {editable ? (
            <div className="flex items-center gap-3 text-[13px] text-[#344054]">
              <span className="text-[12px] text-[#667085]">Post to</span>
              {available.length === 0 && <span className="text-[12px] text-[#B54708]">No platform set up yet</span>}
              {available.includes('instagram') && <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={post.platforms?.includes('instagram')} onChange={() => togglePlatform('instagram')} /><Instagram size={14} /> Instagram</label>}
              {available.includes('facebook') && <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={post.platforms?.includes('facebook')} onChange={() => togglePlatform('facebook')} /><Facebook size={14} /> Facebook</label>}
            </div>
          ) : <span />}
          <div className="flex flex-wrap gap-2">
            {post.status === 'posted' && post.instagram?.status !== 'posted' && options.instagramEnabled && (
              <button className="btn-outline text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('send', () => socialAPI.send(post._id, 'instagram'), 'Posted to Instagram')}><Instagram size={14} /> {post.instagram?.status === 'failed' ? 'Retry Instagram' : 'Post to Instagram'}</button>
            )}
            {post.status === 'posted' && !post.postId && options.facebookConfigured && (
              <button className="btn-outline text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('send', () => socialAPI.send(post._id, 'facebook'), 'Posted to Facebook')}><Facebook size={14} /> Post to Facebook</button>
            )}
            {['draft', 'failed'].includes(post.status) && (
              <button className="btn-ghost text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('reject', () => socialAPI.reject(post._id), 'Rejected — this slot won’t post')}><XCircle size={14} /> Reject</button>
            )}
            {['rejected', 'failed'].includes(post.status) && post.slotTime && new Date(post.scheduledFor) > new Date() && (
              <button className="btn-outline text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('restore', () => socialAPI.restore(post._id), 'Back in the schedule')}><RotateCcw size={14} /> Restore</button>
            )}
            {editable && (
              <button className="btn-primary text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50" disabled={!!busy || dirty || designDirty || drawing(post) || !available.length}
                title={drawing(post) ? 'Still drawing' : dirty || designDirty ? 'Save your changes first' : ''}
                onClick={() => { if (window.confirm('Post this now? It goes public straight away.')) run('publish', () => socialAPI.publish(post._id), 'Posted'); }}>
                {busy === 'publish' ? <Spinner size={14} /> : <Send size={14} />} Post now
              </button>
            )}
            <button className="btn-ghost text-[13px] px-3 py-1.5 rounded-lg" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── New post ────────────────────────────────────────────────────────
function NewPost({ options, onCreated, onClose }) {
  const [format, setFormat] = useState('feature');
  const [topic, setTopic] = useState('');
  const [postAs, setPostAs] = useState('image');
  const [accent, setAccent] = useState('');
  const [theme, setTheme] = useState('');
  const [busy, setBusy] = useState(false);
  const topics = options.topics?.[format] || [];
  const create = async () => {
    setBusy(true);
    try {
      const design = { ...(accent ? { accent } : {}), ...(theme ? { theme } : {}) };
      const { data } = await socialAPI.create({ format, topic: topic || undefined, postAs, design });
      toast.success(postAs === 'video' ? 'Draft made — the Reel takes a few minutes to record' : 'Draft made — drawing it now');
      onCreated(data.post);
    } catch (e) {
      toast.error(err(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="p-6 space-y-4">
      <p className="text-[13px] text-[#475467]">A one-off post outside the schedule. It's drawn as a draft so you can fine-tune the design and caption before it goes out.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label">Type of post</label>
          <select className="input-field" value={format} onChange={(e) => { setFormat(e.target.value); setTopic(''); }}>
            {options.formats?.map((f) => <option key={f} value={f}>{FORMAT_LABEL[f] || f}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label">Topic</label>
          <select className="input-field" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!topics.length}>
            <option value="">{topics.length ? 'Automatic' : 'Latest'}</option>
            {topics.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="field-label">Post as</label>
        <div className="tabs w-full">
          {[['image', 'Picture'], ['video', 'Reel (video)']].map(([k, l]) => (
            <button key={k} type="button" className="tab flex-1 text-center" onClick={() => setPostAs(k)}
              style={postAs === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined}>{l}</button>
          ))}
        </div>
      </div>
      <ColourField label="Accent colour (optional)" value={accent} onChange={setAccent} swatches={options.swatches || []} allowNone />
      <div>
        <label className="field-label">Background</label>
        <select className="input-field" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="">Default for this post</option>
          {options.themes?.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button className="btn-ghost px-3 py-2 rounded-lg text-[13px]" onClick={onClose}>Cancel</button>
        <button className="btn-primary px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5 disabled:opacity-50" disabled={busy} onClick={create}>
          {busy ? <Spinner size={14} /> : <Plus size={14} />} Create draft
        </button>
      </div>
    </div>
  );
}

// ── Cards / rows ────────────────────────────────────────────────────
function PlatformIcons({ post }) {
  return (
    <span className="inline-flex items-center gap-1 text-[#667085]">
      {post.platforms?.includes('instagram') && <Instagram size={13} />}
      {post.platforms?.includes('facebook') && <Facebook size={13} />}
      {post.postAs === 'video' && <Play size={13} />}
    </span>
  );
}

function SlotCard({ item, onOpen, onPrepare, preparing }) {
  const planned = item.status === 'planned';
  return (
    <div className="glass-card p-3 flex flex-col gap-2.5">
      <button className="text-left" onClick={() => !planned && onOpen(item)} disabled={planned}><PostImage post={item} /></button>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#101828] truncate capitalize">{FORMAT_LABEL[item.format] || item.format}{topicLabel(item)}</p>
          <p className="text-[12px] text-[#667085]">{item.slotTime ? when(item.scheduledFor) : `One-off · ${when(item.createdAt)}`}</p>
        </div>
        <StatusBadge status={item.status} />
      </div>
      <div className="flex items-center justify-between gap-2">
        {planned ? (
          <button className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 w-full justify-center disabled:opacity-50" disabled={preparing} onClick={() => onPrepare(item)}>
            {preparing ? <Spinner size={13} /> : <Sparkles size={13} />} {preparing ? 'Starting…' : 'Draw it now'}
          </button>
        ) : (
          <>
            <PlatformIcons post={item} />
            <button className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg" onClick={() => onOpen(item)}>Review &amp; design</button>
          </>
        )}
      </div>
    </div>
  );
}

function HistoryRow({ post, onOpen }) {
  const e = post.engagement;
  return (
    <div className="glass-card p-3 flex gap-3 items-center">
      <button className="w-16 flex-shrink-0" onClick={() => onOpen(post)}><PostImage post={post} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[13px] font-semibold text-[#101828] capitalize">{FORMAT_LABEL[post.format] || post.format}{topicLabel(post)}</p>
          <StatusBadge status={post.status} />
          {post.postAs === 'video' && <span className="badge inline-flex items-center gap-1"><Film size={11} /> Reel</span>}
        </div>
        <p className="text-[12px] text-[#667085] truncate">{when(post.postedAt || post.scheduledFor || post.createdAt)}{post.postedBy ? ` · by ${post.postedBy}` : ''}</p>
        {(post.error || post.instagram?.error) && <p className="text-[12px] text-[#B42318] truncate">{post.instagram?.error ? `Instagram: ${post.instagram.error}` : post.error}</p>}
      </div>
      {e && (
        <div className="hidden sm:flex items-center gap-3 text-[12px] text-[#475467]">
          <span className="inline-flex items-center gap-1"><Heart size={13} />{e.reactions ?? 0}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle size={13} />{e.comments ?? 0}</span>
          <span className="inline-flex items-center gap-1"><Share2 size={13} />{e.shares ?? 0}</span>
        </div>
      )}
      <div className="flex items-center gap-1.5">
        {post.instagram?.postUrl && <a className="btn-ghost p-1.5 rounded-lg" href={post.instagram.postUrl} target="_blank" rel="noreferrer" title="Open on Instagram"><Instagram size={15} /></a>}
        {post.postUrl && <a className="btn-ghost p-1.5 rounded-lg" href={post.postUrl} target="_blank" rel="noreferrer" title="Open on Facebook"><Facebook size={15} /></a>}
        <button className="btn-outline text-[12px] px-2.5 py-1.5 rounded-lg" onClick={() => onOpen(post)}>Open</button>
      </div>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────
export default function Social() {
  const [options, setOptions] = useState(null);
  const [tab, setTab] = useState('upcoming');
  const [days, setDays] = useState(3);
  const [upcoming, setUpcoming] = useState({ items: [], oneOffs: [] });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  const [preparing, setPreparing] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const loadedOnce = useRef(false);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const [o, u, h] = await Promise.all([
        loadedOnce.current ? Promise.resolve(null) : socialAPI.options(),
        socialAPI.upcoming(days),
        socialAPI.history(),
      ]);
      if (o) setOptions(o.data);
      setUpcoming(u.data);
      setHistory(h.data.items);
      loadedOnce.current = true;
    } catch (e) {
      if (!quiet) toast.error(err(e));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [days]);
  useEffect(() => { load(); }, [load]);

  // While anything is being drawn, refresh the lists quietly.
  const anyDrawing = useMemo(() => [...upcoming.items, ...upcoming.oneOffs].some(drawing), [upcoming]);
  useEffect(() => {
    if (!anyDrawing) return undefined;
    const t = setInterval(() => load({ quiet: true }), 8000);
    return () => clearInterval(t);
  }, [anyDrawing, load]);

  const replace = useCallback((post) => {
    const swap = (list) => list.map((x) => ((x._id && x._id === post._id) || (x.slotKey && x.slotKey === post.slotKey) ? post : x));
    setUpcoming((u) => ({ items: swap(u.items), oneOffs: u.oneOffs.some((x) => x._id === post._id) ? swap(u.oneOffs) : u.oneOffs }));
    setHistory((h) => (h.some((x) => x._id === post._id) ? swap(h) : post.status === 'posted' ? [post, ...h] : h));
    setOpen((o) => (o && o._id === post._id ? post : o));
  }, []);

  const prepare = async (item) => {
    setPreparing(item.slotKey);
    try {
      const { data } = await socialAPI.prepare(item.slotKey);
      replace(data.post);
    } catch (e) {
      toast.error(err(e));
    } finally {
      setPreparing('');
    }
  };

  const refreshStats = async () => {
    setRefreshing(true);
    try {
      const { data } = await socialAPI.refreshStats();
      if (data.skipped) toast(data.skipped);
      else if (data.needsPermission) toast.error('Facebook needs the pages_read_user_content permission to read reactions');
      else toast.success(`Updated ${data.updated} post${data.updated === 1 ? '' : 's'}${data.followers != null ? ` · ${data.followers} followers` : ''}`);
      setHistory((await socialAPI.history()).data.items);
    } catch (e) {
      toast.error(err(e));
    } finally {
      setRefreshing(false);
    }
  };

  const toReview = upcoming.items.filter((i) => i.status === 'draft').length + upcoming.oneOffs.length;
  const activeTab = (k) => (tab === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined);

  return (
    <div>
      <PageHeader
        description="Instagram and Facebook posts made from the real app screens on the landing page, four a day. Each is ready to review about a day ahead; anything you don't touch goes out as drafted."
        actions={(
          <>
            <button className="btn-outline px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5" onClick={() => load()} disabled={loading}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh</button>
            <button className="btn-primary px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5" onClick={() => setCreating(true)} disabled={!options}><Plus size={14} /> New post</button>
          </>
        )}
      />

      {options && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <Chip ok={options.enabled}>{options.enabled ? `Schedule on · ${options.slots.join(', ')} Lagos` : 'Schedule off (SOCIAL_DAILY_POSTS_ENABLED)'}</Chip>
          <Chip ok={options.instagramEnabled}>{options.instagramEnabled ? 'Instagram connected' : 'Instagram not connected'}</Chip>
          {options.facebookConfigured && <Chip ok>Facebook connected</Chip>}
          <Chip ok={options.renderer?.chrome && options.renderer?.ffmpeg}>{options.renderer?.chrome ? (options.renderer.ffmpeg ? 'Renderer ready' : 'No ffmpeg — pictures only') : 'Renderer: Chrome missing'}</Chip>
          <Chip ok={options.aiConfigured}>{options.aiConfigured ? 'AI captions on' : 'AI off (GEMINI_API_KEY)'}</Chip>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="tabs">
          <button className="tab" style={activeTab('upcoming')} onClick={() => setTab('upcoming')}>Upcoming {toReview ? `· ${toReview} to review` : ''}</button>
          <button className="tab" style={activeTab('history')} onClick={() => setTab('history')}>History</button>
        </div>
        {tab === 'upcoming' ? (
          <select className="input-field !w-auto text-[13px]" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[1, 3, 7].map((d) => <option key={d} value={d}>Next {d} day{d > 1 ? 's' : ''}</option>)}
          </select>
        ) : options?.facebookConfigured && (
          <button className="btn-outline px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5 disabled:opacity-50" disabled={refreshing} onClick={refreshStats}>
            {refreshing ? <Spinner size={14} /> : <Heart size={14} />} Refresh reactions
          </button>
        )}
      </div>

      {loading && !loadedOnce.current ? (
        <div className="flex justify-center py-20"><Spinner size={28} /></div>
      ) : tab === 'upcoming' ? (
        <>
          {!!upcoming.oneOffs.length && (
            <>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#667085] mb-2">One-off drafts</p>
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 mb-6">
                {upcoming.oneOffs.map((p) => <SlotCard key={p._id} item={p} onOpen={setOpen} onPrepare={prepare} />)}
              </div>
            </>
          )}
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#667085] mb-2">Schedule</p>
          {upcoming.items.length ? (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {upcoming.items.map((i) => <SlotCard key={i.slotKey} item={i} onOpen={setOpen} onPrepare={prepare} preparing={preparing === i.slotKey} />)}
            </div>
          ) : <p className="text-[13px] text-[#667085]">No upcoming slots.</p>}
          <p className="text-[12px] text-[#98A2B3] mt-3">Slots are drawn about a day ahead; “Draw it now” draws one early. Reels take a few minutes to record.</p>
        </>
      ) : (
        <div className="space-y-2">
          {history.length ? history.map((p) => <HistoryRow key={p._id} post={p} onOpen={setOpen} />) : <p className="text-[13px] text-[#667085]">Nothing posted yet.</p>}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${FORMAT_LABEL[open.format] || 'Post'}${open.slotTime ? ` · ${when(open.scheduledFor)}` : ''}` : ''} size="xl">
        {open && options && <Editor key={open._id} post={open} options={options} onChange={replace} onClose={() => setOpen(null)} />}
      </Modal>
      <Modal open={creating} onClose={() => setCreating(false)} title="New social post" size="md">
        {creating && options && (
          <NewPost options={options} onClose={() => setCreating(false)} onCreated={(post) => {
            setCreating(false);
            setUpcoming((u) => ({ ...u, oneOffs: [post, ...u.oneOffs] }));
            setTab('upcoming');
            setOpen(post);
          }} />
        )}
      </Modal>
    </div>
  );
}
