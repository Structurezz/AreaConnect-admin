import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw, Plus, Sparkles, Facebook, Instagram, MessageCircle, Heart, Share2, Check, Upload, Send,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { socialAPI } from '../api';
import PageHeader from '../components/ui/PageHeader';
import Modal from '../components/ui/Modal';
import Spinner from '../components/ui/Spinner';
import { FORMAT_LABEL, errMsg as err, when, drawing, topicText, kindOf, StatusBadge, KindBadge, PostImage, Chip } from '../components/social/shared';

const topicLabel = (p) => (topicText(p) ? ` · ${topicText(p)}` : '');
// "3 Reels · 4 pictures · 1 blog post"
const mixText = (kinds) => ['reel', 'picture', 'blog'].map((k) => {
  const n = kinds.filter((x) => x === k).length;
  const word = { reel: 'Reel', picture: 'picture', blog: 'blog post' }[k];
  return n ? `${n} ${word}${n === 1 ? '' : 's'}` : null;
}).filter(Boolean).join(' · ');
// Schedule items grouped by Lagos day, in order.
const byDay = (items) => {
  const groups = new Map();
  for (const i of items) {
    const d = new Date(i.scheduledFor).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' });
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(i);
  }
  return [...groups];
};

// Admin → Social posts: the schedule of upcoming drafts and the history.
// Every picture and Reel is drawn by the landing ad studio on the real app
// mockups. A post opens on its own page (SocialPost.jsx) to change its
// design, caption or topic and to post it.

// ── New post ────────────────────────────────────────────────────────
function NewPost({ options, onCreated, onClose }) {
  const [mode, setMode] = useState('upload');
  return (
    <div className="p-6 space-y-4">
      <div className="inline-flex p-0.5 rounded-lg w-full" style={{ background: '#F2F4F7', border: '1px solid #EAECF0' }}>
        {[['upload', 'Upload your own', Upload], ['make', 'Make one for me', Sparkles]].map(([k, l, Icon]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[12.5px] font-medium"
            style={mode === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.08)' } : { color: '#667085' }}><Icon size={13} />{l}</button>
        ))}
      </div>
      {mode === 'upload' ? <UploadPost options={options} onCreated={onCreated} onClose={onClose} /> : <MakePost options={options} onCreated={onCreated} onClose={onClose} />}
    </div>
  );
}

// The admin's own picture or video and caption: post now, schedule, or keep
// as a draft to post from its page.
function UploadPost({ options, onCreated, onClose }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const available = [...(options.instagramEnabled ? ['instagram'] : []), ...(options.facebookConfigured ? ['facebook'] : [])];
  const [platforms, setPlatforms] = useState(available);
  const [when_, setWhen] = useState('now');
  const [at, setAt] = useState('');
  const [progress, setProgress] = useState(null);
  const [drag, setDrag] = useState(false);
  const video = file && file.type.startsWith('video/');

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const pick = (f) => {
    if (!f) return;
    if (!/^(image\/(jpeg|png|webp)|video\/)/.test(f.type)) return toast.error('Use a JPEG, PNG or WebP picture, or an MP4 / MOV video');
    if (f.size > 150 * 1024 * 1024) return toast.error('That file is too big (150 MB max)');
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async () => {
    if (!file) return toast.error('Choose a picture or video');
    if (!caption.trim()) return toast.error('Write a caption');
    if (!platforms.length) return toast.error('Pick where to post it');
    if (when_ === 'later' && (!at || new Date(at) <= new Date())) return toast.error('Pick a time in the future');
    const form = new FormData();
    form.append('file', file);
    form.append('caption', caption.trim());
    form.append('platforms', JSON.stringify(platforms));
    if (when_ === 'later') form.append('scheduledFor', new Date(at).toISOString());
    setProgress(0);
    try {
      const { data } = await socialAPI.upload(form, (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)));
      let post = data.post;
      if (when_ === 'now' && !video) {
        try {
          post = (await socialAPI.publish(post._id)).data.post;
          toast.success('Posted');
        } catch (e) {
          toast.error(err(e));
        }
      } else if (when_ === 'now' && video) {
        toast.success('Uploaded — preparing the video for Instagram. Post it from its page when it’s ready.');
      } else {
        toast.success(when_ === 'later' ? 'Scheduled' : 'Saved as a draft');
      }
      onCreated(post);
    } catch (e) {
      toast.error(err(e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        className="block rounded-xl cursor-pointer overflow-hidden transition-colors"
        style={{ border: `1.5px dashed ${drag ? '#7F56D9' : '#D0D5DD'}`, background: drag ? '#FAF8FF' : '#F9FAFB' }}>
        <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        {file ? (
          <div className="flex gap-3 p-3 items-center">
            <div className="w-24 flex-shrink-0 rounded-lg overflow-hidden bg-black" style={{ aspectRatio: '4 / 5' }}>
              {video ? <video src={preview} muted autoPlay loop playsInline className="w-full h-full object-cover" /> : <img src={preview} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="min-w-0 text-[12.5px]">
              <p className="font-semibold text-[#101828] truncate">{file.name}</p>
              <p className="text-[#667085]">{video ? 'Video → posted as a Reel' : 'Picture'} · {(file.size / 1048576).toFixed(1)} MB</p>
              <p className="text-[#6941C6] mt-1">Change file</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
            <span className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg,#7F56D9,#ec4899)' }}><Upload size={18} /></span>
            <p className="text-[13px] font-semibold text-[#101828]">Drop a picture or video here</p>
            <p className="text-[11.5px] text-[#667085]">JPEG, PNG, WebP, MP4 or MOV · up to 150 MB. Pictures are fitted to Instagram’s shapes; videos are converted for Reels.</p>
          </div>
        )}
      </label>

      <div>
        <div className="flex justify-between mb-1.5"><label className="field-label !mb-0">Caption</label><span className="text-[11px] text-[#98A2B3]">{caption.length} / 2,200</span></div>
        <textarea className="input-field text-[13px] leading-relaxed" rows={6} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Say something about it… add hashtags at the end" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label">Post to</label>
          <div className="flex gap-2">
            {[['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook']].map(([k, Icon, l]) => {
              const can = available.includes(k);
              const on = platforms.includes(k);
              return (
                <button key={k} type="button" disabled={!can} onClick={() => setPlatforms((p) => (on ? p.filter((x) => x !== k) : [...p, k]))}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium disabled:cursor-not-allowed"
                  title={can ? '' : `${l} isn't connected`}
                  style={on ? { background: '#F4F3FF', color: '#5925DC', border: '1px solid #BDB4FE' } : { background: '#fff', color: can ? '#475467' : '#D0D5DD', border: '1px solid #EAECF0' }}>
                  <Icon size={13} />{l}{on && <Check size={12} />}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className="field-label">When</label>
          <select className="input-field text-[13px]" value={when_} onChange={(e) => setWhen(e.target.value)}>
            <option value="now">Post now</option>
            <option value="later">Schedule for later</option>
            <option value="draft">Save as a draft</option>
          </select>
        </div>
      </div>
      {when_ === 'later' && (
        <div>
          <label className="field-label">Date and time (your time)</label>
          <input type="datetime-local" className="input-field text-[13px]" value={at} onChange={(e) => setAt(e.target.value)} />
        </div>
      )}
      {when_ === 'now' && video && <p className="text-[11.5px] text-[#667085]">Videos need a minute or two to convert for Instagram first; you’ll post it from its page once it’s ready.</p>}

      <div className="flex items-center justify-end gap-2 pt-1">
        {progress != null && <span className="text-[12px] text-[#667085] mr-auto">Uploading… {progress}%</span>}
        <button className="btn-ghost px-3 py-2 rounded-lg text-[13px]" onClick={onClose}>Cancel</button>
        <button className="px-3.5 py-2 rounded-lg text-[13px] font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50" style={{ background: '#101828' }} disabled={progress != null} onClick={submit}>
          {progress != null ? <Spinner size={14} /> : when_ === 'now' && !video ? <Send size={14} /> : <Upload size={14} />}
          {when_ === 'now' ? (video ? 'Upload' : 'Post now') : when_ === 'later' ? 'Schedule' : 'Save draft'}
        </button>
      </div>
    </div>
  );
}

function MakePost({ options, onCreated, onClose }) {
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
    <div className="space-y-4">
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
      <div>
        <label className="field-label">Accent colour (optional — you can fine-tune it after)</label>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setAccent('')} className="h-7 px-2 rounded-md text-[11px] font-medium" style={!accent ? { background: '#101828', color: '#fff' } : { border: '1px solid #D0D5DD' }}>Default</button>
          {(options.swatches || []).map((sw) => (
            <button key={sw.value} type="button" title={sw.label} onClick={() => setAccent(sw.value)} className="relative w-7 h-7 rounded-md" style={{ background: sw.value }}>
              {accent === sw.value && <Check size={13} className="absolute inset-0 m-auto text-white" />}
            </button>
          ))}
        </div>
      </div>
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
          <KindBadge post={post} />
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
  const navigate = useNavigate();
  const openPost = (p) => p?._id && navigate(`/social/${p._id}`);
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
  }, []);

  const prepare = async (item) => {
    setPreparing(item.slotKey);
    try {
      const { data } = await socialAPI.prepare(item.slotKey);
      replace(data.post);
      openPost(data.post);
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

  const [savingPerDay, setSavingPerDay] = useState(false);
  const setPerDay = async (n) => {
    if (n === options?.postsPerDay) return;
    setSavingPerDay(true);
    try {
      const { data } = await socialAPI.settings({ postsPerDay: n });
      setOptions((o) => ({ ...o, postsPerDay: data.postsPerDay, slots: data.slots }));
      toast.success(`${data.postsPerDay} posts a day — new slots are drawn over the next hour`);
      load({ quiet: true });
    } catch (e) {
      toast.error(err(e));
    } finally {
      setSavingPerDay(false);
    }
  };

  const toReview = upcoming.items.filter((i) => i.status === 'draft').length + upcoming.oneOffs.length;
  const activeTab = (k) => (tab === k ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.06)' } : undefined);

  return (
    <div>
      <PageHeader
        description="Instagram and Facebook posts made from the real app screens on the landing page, 2 to 4 a day, at least 2 hours apart and never at night. Each is ready to review about a day ahead; anything you don't touch goes out as drafted."
        actions={(
          <>
            <button className="btn-outline px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5" onClick={() => load()} disabled={loading}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh</button>
            <button className="btn-primary px-3 py-2 rounded-lg text-[13px] inline-flex items-center gap-1.5" onClick={() => setCreating(true)} disabled={!options}><Plus size={14} /> New post</button>
          </>
        )}
      />

      {options?.pause?.until && new Date(options.pause.until) > new Date() && (
        <div className="rounded-xl px-4 py-3 mb-4 flex flex-wrap items-start gap-3" style={{ background: '#FEF3F2', border: '1px solid #FECDCA' }}>
          <div className="flex-1 min-w-[240px]">
            <p className="text-[13px] font-semibold text-[#B42318]">All posting is paused until {new Date(options.pause.until).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Lagos)</p>
            <p className="text-[12px] text-[#912018] mt-0.5">Instagram said: {options.pause.reason}</p>
            <p className="text-[12px] text-[#912018] mt-1">Nothing is retried while paused. Open the Instagram app and clear any warning or security check, make sure the token is still valid, then resume. Each new block pauses for twice as long (strike {options.pause.strikes}).</p>
          </div>
          <button className="btn-outline px-3 py-2 rounded-lg text-[13px]" onClick={async () => {
            if (!window.confirm('Resume posting? Only do this after clearing the warning in the Instagram app.')) return;
            try { await socialAPI.resume(); toast.success('Posting resumed'); load({ quiet: true }); } catch (e) { toast.error(err(e)); }
          }}>Resume posting</button>
        </div>
      )}

      {options && (
        <div className="glass-card px-4 py-3 mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div>
            <p className="text-[12px] font-semibold text-[#101828]">Posts a day</p>
            <p className="text-[11.5px] text-[#667085]">Every day mixes pictures, Reels and a blog post. Never more than {options.maxPerDay} a day, {options.minGapHours || 2}h apart, none between {options.quiet?.from || '22:30'} and {options.quiet?.to || '07:00'}.</p>
          </div>
          <div className="inline-flex p-0.5 rounded-lg" style={{ background: '#F2F4F7', border: '1px solid #EAECF0' }}>
            {Array.from({ length: (options.maxPerDay || 4) - (options.minPerDay || 2) + 1 }, (_, i) => (options.minPerDay || 2) + i).map((n) => (
              <button key={n} type="button" disabled={savingPerDay} onClick={() => setPerDay(n)}
                className="w-9 py-1 rounded-md text-[13px] font-semibold disabled:opacity-60"
                style={options.postsPerDay === n ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.08)' } : { color: '#667085' }}>{n}</button>
            ))}
          </div>
          <div className="ml-auto text-right">
            <p className="text-[18px] leading-none font-semibold text-[#101828]">{options.postedToday ?? 0}<span className="text-[12px] font-medium text-[#98A2B3]"> / {options.maxPerDay} today</span></p>
            <p className="text-[11px] text-[#667085] mt-1 max-w-[260px]">{options.guard && !options.guard.ok && !options.pause?.until ? options.guard.why.split('.')[0] : 'Lagos time'}</p>
          </div>
          {!!options.plan?.length && (
            <div className="w-full flex flex-wrap items-center gap-1.5 pt-2.5" style={{ borderTop: '1px solid #F2F4F7' }}>
              <span className="text-[11.5px] font-medium text-[#475467] mr-1">Each day:</span>
              {options.plan.map((p) => (
                <span key={p.time} className="inline-flex items-center gap-1.5 text-[11.5px] text-[#475467]">
                  <span className="tabular-nums">{p.time}</span><KindBadge kind={p.kind} />
                </span>
              ))}
              <span className="ml-auto text-[11.5px] text-[#667085]">{mixText(options.plan.map((p) => p.kind))}</span>
            </div>
          )}
        </div>
      )}

      {options && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <Chip ok={options.enabled}>{options.enabled ? 'Schedule on' : 'Schedule off (SOCIAL_DAILY_POSTS_ENABLED)'}</Chip>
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
                {upcoming.oneOffs.map((p) => <SlotCard key={p._id} item={p} onOpen={openPost} onPrepare={prepare} />)}
              </div>
            </>
          )}
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#667085] mb-2">Schedule</p>
          {upcoming.items.length ? byDay(upcoming.items).map(([day, items]) => {
            const kinds = items.map(kindOf);
            return (
              <div key={day} className="mb-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <p className="text-[13px] font-semibold text-[#101828]">{day}</p>
                  <p className="text-[12px] text-[#667085]">{mixText(kinds)}{!kinds.includes('reel') && <span className="text-[#B54708]"> · no Reel this day</span>}</p>
                </div>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((i) => <SlotCard key={i.slotKey} item={i} onOpen={openPost} onPrepare={prepare} preparing={preparing === i.slotKey} />)}
                </div>
              </div>
            );
          }) : <p className="text-[13px] text-[#667085]">No upcoming slots.</p>}
          <p className="text-[12px] text-[#98A2B3] mt-3">Slots are drawn about a day ahead; “Draw it now” draws one early. Reels take a few minutes to record.</p>
        </>
      ) : (
        <div className="space-y-2">
          {history.length ? history.map((p) => <HistoryRow key={p._id} post={p} onOpen={openPost} />) : <p className="text-[13px] text-[#667085]">Nothing posted yet.</p>}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New post" size="md">
        {creating && options && (
          <NewPost options={options} onClose={() => setCreating(false)} onCreated={(post) => {
            setCreating(false);
            openPost(post);
          }} />
        )}
      </Modal>
    </div>
  );
}
