import { useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff, AlertTriangle, Loader2, Film, CheckCircle2, Image as ImageIcon, BookOpen } from 'lucide-react';
import { socialAPI } from '../../api';
import Spinner from '../ui/Spinner';

// Shared bits of the Social posts list (pages/Social.jsx) and the post
// detail page (pages/SocialPost.jsx).

export const FORMAT_LABEL = {
  feature: 'Feature', steps: 'How it works', journey: 'How it works', sector: 'Solution', pricing: 'Pricing',
  tip: 'Tip', fun: 'Fun', article: 'Blog article', upload: 'Your upload',
};
export const STATUS = {
  planned:  { label: 'Not drawn yet', tone: '#667085', bg: '#F2F4F7', border: '#E4E7EC', tint: ['#F8FAFC', '#EEF2F6'] },
  draft:    { label: 'Draft',         tone: '#6941C6', bg: '#F4F3FF', border: '#D9D6FE', tint: ['#FAF8FF', '#EFEAFE'] },
  posting:  { label: 'Posting…',      tone: '#B54708', bg: '#FFFAEB', border: '#FEDF89', tint: ['#FFFCF5', '#FEF0C7'] },
  posted:   { label: 'Posted',        tone: '#067647', bg: '#ECFDF3', border: '#ABEFC6', tint: ['#F6FEF9', '#DCFAE6'] },
  failed:   { label: 'Failed',        tone: '#B42318', bg: '#FEF3F2', border: '#FECDCA', tint: ['#FFFBFA', '#FEE4E2'] },
  rejected: { label: 'Rejected',      tone: '#475467', bg: '#F2F4F7', border: '#E4E7EC', tint: ['#F9FAFB', '#EAECF0'] },
};
// What actually goes out: a picture, a Reel or a blog post.
export const KIND = {
  picture: { label: 'Picture', icon: ImageIcon, tone: '#175CD3', bg: '#EFF8FF', border: '#B2DDFF' },
  reel:    { label: 'Reel',    icon: Film,      tone: '#C11574', bg: '#FDF2FA', border: '#FCCEEE' },
  blog:    { label: 'Blog',    icon: BookOpen,  tone: '#067647', bg: '#ECFDF3', border: '#ABEFC6' },
};
export const kindOf = (p) => (p?.postAs === 'video' ? 'reel' : p?.format === 'article' ? 'blog' : 'picture');
export function KindBadge({ kind, post, className = '' }) {
  const k = KIND[kind || kindOf(post)];
  const Icon = k.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${className}`} style={{ background: k.bg, color: k.tone, border: `1px solid ${k.border}` }}>
      <Icon size={11} />{k.label}
    </span>
  );
}
export const SIZE_PX = { feed: [720, 900], square: [720, 720], story: [720, 1280] };
export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
export const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const drawing = (p) => ['pending', 'rendering'].includes(p?.renderStatus);
export const topicText = (p) => (p?.topic && !['latest', 'plans'].includes(p.topic) ? p.topic.replace(/-/g, ' ') : '');
export const b64url = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.planned;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={{ background: s.bg, color: s.tone, border: `1px solid ${s.border}` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.tone }} />{s.label}
    </span>
  );
}

// Rendered files need the auth header, so they're fetched as blobs and
// cached per post + render time.
const blobCache = new Map();
export function useBlob(post, kind) {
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
  return { url, failed };
}

export function PostImage({ post, className = '', rounded = 'rounded-lg', badge = true }) {
  const { url, failed } = useBlob(post, 'image');
  return (
    <div className={`relative w-full overflow-hidden ${rounded} ${className}`} style={{ aspectRatio: post?.spec?.size === 'square' ? '1 / 1' : '4 / 5', background: '#F2F4F7' }}>
      {url && <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
      {!url && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[12px] text-[#667085] text-center px-3">
          {drawing(post) ? <><Loader2 size={20} className="animate-spin text-[#7F56D9]" />{post.postAs === 'video' ? 'Drawing picture and Reel…' : 'Drawing…'}</>
            : post?.renderStatus === 'failed' ? <><AlertTriangle size={20} className="text-[#B42318]" /><span className="text-[#B42318]">Couldn't draw it</span></>
              : failed ? <ImageOff size={22} /> : post?._id ? <Spinner size={20} /> : <><ImageOff size={22} />Not drawn yet</>}
        </div>
      )}
      {badge && post && <KindBadge post={post} className="absolute top-2 left-2 shadow-sm" />}
    </div>
  );
}

// The ad studio, live and animated, scaled to fit. Edits go by postMessage
// so it updates without reloading.
export function LivePreview({ studioUrl, spec, width = 320, size = 'feed' }) {
  const ref = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [w, h] = SIZE_PX[size] || SIZE_PX.feed;
  const scale = width / w;
  const src = useMemo(() => `${studioUrl}?social=${b64url(spec)}`, [studioUrl, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const origin = useMemo(() => { try { return new URL(studioUrl).origin; } catch { return '*'; } }, [studioUrl]);
  useEffect(() => { setLoaded(false); }, [src]);
  useEffect(() => {
    if (loaded) ref.current?.contentWindow?.postMessage({ type: 'social-spec', spec }, origin);
  }, [spec, loaded, origin]);
  return (
    <div className="relative overflow-hidden rounded-lg" style={{ width, height: h * scale, background: '#F2F4F7' }}>
      {!loaded && <div className="absolute inset-0 flex items-center justify-center"><Spinner size={20} /></div>}
      <iframe ref={ref} title="Live preview" src={src} onLoad={() => setLoaded(true)} scrolling="no"
        style={{ width: w, height: h, border: 0, transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }} />
    </div>
  );
}

export function Chip({ ok, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium"
      style={ok ? { background: '#ECFDF3', color: '#067647', border: '1px solid #ABEFC6' } : { background: '#FFFAEB', color: '#B54708', border: '1px solid #FEDF89' }}>
      {ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}{children}
    </span>
  );
}
