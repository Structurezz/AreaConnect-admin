import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Send, XCircle, RotateCcw, Sparkles, Wand2, Save, ExternalLink, Palette, Film, Image as ImageIcon,
  Facebook, Instagram, CalendarClock, MessageCircle, Heart, Bookmark, AlertTriangle, CheckCircle2, Undo2, Loader2,
  RefreshCw, Type, Smartphone, History, Shuffle, MessageSquare, Check, Clock, RectangleVertical, Square,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { socialAPI } from '../api';
import Spinner from '../components/ui/Spinner';
import {
  FORMAT_LABEL, STATUS, errMsg, when, drawing, topicText, StatusBadge, PostImage, LivePreview, useBlob,
} from '../components/social/shared';

// One social post: preview (live studio, rendered picture, Reel, and how it
// will look on Instagram), the facts, and tabs to change its design,
// caption, topic, and see what happened to it.

const FORMAT_GRADIENT = {
  feature: ['#6366f1', '#8b5cf6'], steps: ['#0ea5e9', '#6366f1'], sector: ['#10b981', '#14b8a6'],
  pricing: ['#059669', '#0f766e'], tip: ['#f59e0b', '#f97316'], fun: ['#ec4899', '#f43f5e'], article: ['#0f172a', '#334155'], upload: ['#7F56D9', '#ec4899'],
};
const BG_SWATCHES = [
  { label: 'Navy', value: '#0b1626' }, { label: 'Ink', value: '#020617' }, { label: 'Deep green', value: '#04241a' },
  { label: 'Plum', value: '#2e1065' }, { label: 'Cream', value: '#fdf8ee' }, { label: 'White', value: '#ffffff' },
];

// "in 3h 20m" / "12m ago"
function relative(d) {
  if (!d) return '';
  const ms = new Date(d) - Date.now();
  const m = Math.round(Math.abs(ms) / 6e4);
  const txt = m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  return ms > 0 ? `in ${txt}` : `${txt} ago`;
}

// Instagram drops links and adds its hashtags server-side; show roughly that.
function instagramText(caption = '') {
  return String(caption).replace(/\s*👉[^\n]*https?:\/\/\S+/g, '').replace(/https?:\/\/\S+/g, '').replace(/\n{3,}/g, '\n\n').trim()
    + (/link in bio/i.test(caption) ? '' : '\n\n🔗 Start your free trial at area-connector.com (link in bio)');
}

// ── Small building blocks ───────────────────────────────────────────
function Seg({ items, value, onChange, size = 'md' }) {
  return (
    <div className="inline-flex p-0.5 rounded-lg w-full" style={{ background: '#F2F4F7', border: '1px solid #EAECF0' }}>
      {items.map(({ key, label, icon: Icon, disabled }) => (
        <button key={key} type="button" disabled={disabled} onClick={() => onChange(key)}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all disabled:opacity-40 ${size === 'sm' ? 'text-[11.5px] py-1' : 'text-[12.5px] py-1.5'}`}
          style={value === key ? { background: '#fff', color: '#101828', boxShadow: '0 1px 2px rgba(16,24,40,.08)' } : { color: '#667085' }}>
          {Icon && <Icon size={size === 'sm' ? 12 : 13} />}{label}
        </button>
      ))}
    </div>
  );
}

function Fact({ icon: Icon, label, children, tone = '#6366f1' }) {
  return (
    <div className="rounded-xl p-3 bg-white" style={{ border: '1px solid #EAECF0' }}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085] mb-1.5">
        <span className="w-5 h-5 rounded-md flex items-center justify-center" style={{ background: `${tone}14`, color: tone }}><Icon size={12} /></span>{label}
      </div>
      <div className="text-[13px] font-semibold text-[#101828]">{children}</div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-[12px] font-medium text-[#344054]">{label}</span>
        {hint && <span className="text-[11px] text-[#98A2B3]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Group({ icon: Icon, title, children, tone = '#7F56D9' }) {
  return (
    <section className="py-5 first:pt-0" style={{ borderTop: '1px solid #F2F4F7' }}>
      <h3 className="flex items-center gap-2 text-[13px] font-semibold text-[#101828] mb-3">
        <span className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: `${tone}14`, color: tone }}><Icon size={13} /></span>{title}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Swatch({ value, selected, onClick, title }) {
  const light = /^#(f|e|d)/i.test(value);
  return (
    <button type="button" title={title} onClick={onClick}
      className="relative w-8 h-8 rounded-lg transition-transform hover:scale-110"
      style={{ background: value, boxShadow: selected ? `0 0 0 2px #fff, 0 0 0 4px ${light ? '#101828' : value}` : light ? 'inset 0 0 0 1px #D0D5DD' : 'none' }}>
      {selected && <Check size={14} className="absolute inset-0 m-auto" style={{ color: light ? '#101828' : '#fff' }} />}
    </button>
  );
}

function ColourPicker({ value, onChange, swatches, allowAuto = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowAuto && (
        <button type="button" onClick={() => onChange('')} className="h-8 px-2.5 rounded-lg text-[11.5px] font-medium"
          style={!value ? { background: '#101828', color: '#fff' } : { background: '#fff', color: '#475467', border: '1px solid #D0D5DD' }}>Theme</button>
      )}
      {swatches.map((s) => <Swatch key={s.value} value={s.value} title={s.label} selected={value?.toLowerCase() === s.value} onClick={() => onChange(s.value)} />)}
      <label className="relative w-8 h-8 rounded-lg overflow-hidden cursor-pointer" title="Pick any colour"
        style={{ background: 'conic-gradient(#ef4444, #f59e0b, #84cc16, #10b981, #06b6d4, #6366f1, #d946ef, #ef4444)' }}>
        <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={value || '#10b981'} onChange={(e) => onChange(e.target.value)} />
      </label>
      <div className="flex items-center rounded-lg overflow-hidden" style={{ border: '1px solid #D0D5DD' }}>
        <span className="w-6 h-8" style={{ background: value || 'transparent' }} />
        <input className="w-[82px] h-8 px-2 text-[12px] font-mono outline-none" value={value || ''} placeholder="#hex"
          onChange={(e) => { const v = e.target.value.trim(); if (!v || /^#[0-9a-f]{0,6}$/i.test(v)) onChange(v); }} />
      </div>
    </div>
  );
}

// Little drawings of each background and layout, so the choice is visual.
function ThemeCard({ theme, accent, selected, onClick }) {
  const bg = theme.key === 'dark' ? `linear-gradient(160deg,#020617,#0f172a 60%,${accent}55)`
    : theme.key === 'bold' ? `linear-gradient(150deg,${accent},${accent}cc 55%,#020617 140%)`
      : `linear-gradient(160deg,#fff,#f8fafc 50%,${accent}33)`;
  const ink = theme.key === 'light' ? '#0f172a' : '#fff';
  return (
    <button type="button" onClick={onClick} className="flex-1 rounded-xl p-1.5 text-left transition-all"
      style={{ border: selected ? '2px solid #7F56D9' : '1px solid #EAECF0', background: '#fff' }}>
      <div className="h-14 rounded-lg relative overflow-hidden" style={{ background: bg, border: theme.key === 'light' ? '1px solid #EAECF0' : 'none' }}>
        <span className="absolute left-2 top-2.5 h-1.5 w-8 rounded-full" style={{ background: ink, opacity: 0.85 }} />
        <span className="absolute left-2 top-5 h-1.5 w-6 rounded-full" style={{ background: theme.key === 'bold' ? ink : accent }} />
        <span className="absolute right-2 top-2 bottom-2 w-5 rounded-md" style={{ background: theme.key === 'light' ? '#0f172a' : '#ffffffcc' }} />
      </div>
      <div className="text-[11.5px] font-medium text-[#344054] mt-1.5 px-0.5 flex items-center justify-between">{theme.label}{selected && <Check size={12} className="text-[#7F56D9]" />}</div>
    </button>
  );
}

function LayoutCard({ layout, selected, onClick }) {
  const split = layout.key === 'split';
  return (
    <button type="button" onClick={onClick} className="flex-1 rounded-xl p-1.5 text-left"
      style={{ border: selected ? '2px solid #7F56D9' : '1px solid #EAECF0', background: '#fff' }}>
      <div className="h-14 rounded-lg relative" style={{ background: '#F8FAFC', border: '1px solid #EAECF0' }}>
        {split ? (
          <>
            <span className="absolute left-2 top-2.5 h-1.5 w-9 rounded-full bg-[#344054]" />
            <span className="absolute left-2 top-5 h-1.5 w-7 rounded-full bg-[#98A2B3]" />
            <span className="absolute left-2 top-8 h-1 w-8 rounded-full bg-[#D0D5DD]" />
            <span className="absolute right-3 top-1.5 bottom-1.5 w-6 rounded-md bg-[#101828]" />
          </>
        ) : (
          <>
            <span className="absolute left-1/2 -translate-x-1/2 top-2 h-1.5 w-12 rounded-full bg-[#344054]" />
            <span className="absolute left-1/2 -translate-x-1/2 top-4.5 h-1 w-9 rounded-full bg-[#98A2B3]" style={{ top: 18 }} />
            <span className="absolute left-1/2 -translate-x-1/2 bottom-0 h-7 w-6 rounded-t-md bg-[#101828]" />
          </>
        )}
      </div>
      <div className="text-[11.5px] font-medium text-[#344054] mt-1.5 px-0.5 flex items-center justify-between">{split ? 'Text + phone' : 'Centred'}{selected && <Check size={12} className="text-[#7F56D9]" />}</div>
    </button>
  );
}

function Banner({ tone = 'red', children, action }) {
  const c = tone === 'red' ? { bg: '#FEF3F2', bd: '#FECDCA', fg: '#B42318' } : { bg: '#FFFAEB', bd: '#FEDF89', fg: '#B54708' };
  return (
    <div className="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[12.5px]" style={{ background: c.bg, border: `1px solid ${c.bd}`, color: c.fg }}>
      <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">{children}</div>
      {action}
    </div>
  );
}

// ── Instagram preview ───────────────────────────────────────────────
function InstagramPreview({ post, caption }) {
  const [more, setMore] = useState(false);
  const { url: video } = useBlob(post, 'video');
  const text = instagramText(caption);
  return (
    <div className="rounded-xl bg-white overflow-hidden" style={{ border: '1px solid #EAECF0' }}>
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="w-8 h-8 rounded-full p-[2px]" style={{ background: 'linear-gradient(45deg,#f59e0b,#ef4444,#d946ef)' }}>
          <span className="w-full h-full rounded-full bg-white flex items-center justify-center"><span className="w-[26px] h-[26px] rounded-full bg-[#10b981] text-white text-[9px] font-black flex items-center justify-center">AC</span></span>
        </span>
        <div className="leading-tight"><div className="text-[12.5px] font-semibold text-[#101828]">areaconnector</div><div className="text-[10.5px] text-[#667085]">{post.postAs === 'video' ? 'Original audio' : 'Lagos, Nigeria'}</div></div>
      </div>
      {post.postAs === 'video' && video
        ? <video src={video} autoPlay muted loop playsInline className="w-full bg-black" style={{ aspectRatio: '9 / 16' }} />
        : <PostImage post={post} rounded="" badge={false} />}
      <div className="flex items-center gap-3.5 px-3 pt-2.5 text-[#101828]">
        <Heart size={20} /><MessageCircle size={20} /><Send size={19} /><Bookmark size={19} className="ml-auto" />
      </div>
      <div className="px-3 py-2.5 text-[12.5px] text-[#101828] leading-relaxed whitespace-pre-wrap">
        <span className="font-semibold mr-1">areaconnector</span>
        {more || text.length < 140 ? text : <>{text.slice(0, 140).trim()}… <button type="button" className="text-[#667085]" onClick={() => setMore(true)}>more</button></>}
      </div>
    </div>
  );
}

// ── Tabs ────────────────────────────────────────────────────────────
function DesignTab({ options, spec, setField }) {
  const isPhone = ['phone', 'tip'].includes(spec.kind);
  const head = spec.head || ['', ''];
  const points = [...(spec.points || []), '', '', '', ''].slice(0, 4);
  return (
    <div>
      <Group icon={Palette} title="Colour" tone="#ec4899">
        <Field label="Accent" hint="Headline, buttons, ticks"><ColourPicker value={spec.accent} onChange={(v) => setField('accent', v)} swatches={options.swatches || []} /></Field>
        <Field label="Background">
          <div className="flex gap-2">
            {options.themes?.map((t) => <ThemeCard key={t.key} theme={t} accent={spec.accent || '#10b981'} selected={!spec.bg && spec.theme === t.key} onClick={() => { setField('theme', t.key); setField('bg', ''); }} />)}
          </div>
        </Field>
        <Field label="Custom background" hint="Overrides the background style"><ColourPicker value={spec.bg} onChange={(v) => setField('bg', v)} swatches={BG_SWATCHES} allowAuto /></Field>
      </Group>

      {(isPhone || spec.kind !== 'article') && (
        <Group icon={Smartphone} title="Layout & screen" tone="#6366f1">
          {isPhone && (
            <Field label="Layout">
              <div className="flex gap-2">{options.layouts?.map((l) => <LayoutCard key={l.key} layout={l} selected={(spec.layout || 'split') === l.key} onClick={() => setField('layout', l.key)} />)}</div>
            </Field>
          )}
          <Field label="Shape">
            <Seg value={spec.size || 'feed'} onChange={(v) => setField('size', v)} items={[{ key: 'feed', label: 'Feed 4:5', icon: RectangleVertical }, { key: 'square', label: 'Square 1:1', icon: Square }]} />
          </Field>
          {isPhone && (
            <Field label="App screen" hint="Real screens from the landing page">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[188px] overflow-y-auto pr-1">
                {options.phones?.map((p) => {
                  const on = (spec.phone || []).join(':') === p.value;
                  return (
                    <button key={p.value} type="button" onClick={() => setField('phone', p.value.split(':'))}
                      className="text-left rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium truncate transition-colors"
                      style={on ? { background: '#F4F3FF', color: '#5925DC', border: '1px solid #BDB4FE' } : { background: '#fff', color: '#475467', border: '1px solid #EAECF0' }}>
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </Group>
      )}

      {spec.kind !== 'fun' && spec.kind !== 'article' && (
        <Group icon={Type} title="Words on the picture" tone="#f59e0b">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Headline"><input className="input-field text-[13px]" value={head[0] || ''} maxLength={60} onChange={(e) => setField('head', [e.target.value, head[1] || ''])} /></Field>
            <Field label="Second line" hint="In the accent colour"><input className="input-field text-[13px]" value={head[1] || ''} maxLength={60} onChange={(e) => setField('head', [head[0] || '', e.target.value])} /></Field>
          </div>
          {spec.kind !== 'pricing' && (
            <Field label="Sub-heading" hint={`${(spec.sub || '').length}/160`}><input className="input-field text-[13px]" value={spec.sub || ''} maxLength={160} onChange={(e) => setField('sub', e.target.value)} /></Field>
          )}
          {isPhone && (
            <Field label="Points" hint="Short is best — under 30 characters">
              <div className="grid gap-2 sm:grid-cols-2">
                {points.map((pt, i) => (
                  <div key={i} className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full text-[9.5px] font-bold flex items-center justify-center text-white" style={{ background: spec.accent || '#10b981' }}>{i + 1}</span>
                    <input className="input-field text-[13px] !pl-8" value={pt} maxLength={48} placeholder={`Point ${i + 1}`}
                      onChange={(e) => { const next = [...points]; next[i] = e.target.value; setField('points', next.filter((x, j) => x || j < i)); }} />
                  </div>
                ))}
              </div>
            </Field>
          )}
        </Group>
      )}

      <Group icon={Sparkles} title="Extras" tone="#10b981">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Label (top right)"><input className="input-field text-[13px]" value={spec.tag || ''} maxLength={40} onChange={(e) => setField('tag', e.target.value)} /></Field>
          <Field label="Button"><input className="input-field text-[13px]" value={spec.cta || ''} maxLength={40} placeholder="Start your free trial" onChange={(e) => setField('cta', e.target.value)} /></Field>
          <Field label="Greeting"><input className="input-field text-[13px]" value={spec.greeting || ''} maxLength={40} placeholder="e.g. Merry Christmas" onChange={(e) => setField('greeting', e.target.value)} /></Field>
        </div>
        <label className="inline-flex items-center gap-2 text-[12.5px] text-[#344054] cursor-pointer">
          <input type="checkbox" checked={Boolean(spec.festive)} onChange={(e) => setField('festive', e.target.checked)} /> Festive snowflakes
        </label>
      </Group>
    </div>
  );
}

function CaptionTab({ post, options, caption, setCaption, canEdit, editable, busy, run }) {
  const [instruction, setInstruction] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const ask = async (preset) => {
    const data = await run('ai', () => socialAPI.ai(post._id, { preset, instruction, caption }));
    if (data?.captions) setSuggestions(data.captions);
  };
  const len = caption.length;
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[12px] font-medium text-[#344054]">Caption {post.captionEdited && <span className="ml-1 text-[11px] text-[#7F56D9]">· edited by you</span>}</span>
          <span className="text-[11px]" style={{ color: len > 2200 ? '#B42318' : '#98A2B3' }}>{len} / 2,200</span>
        </div>
        <textarea className="input-field font-[inherit] text-[13px] leading-relaxed" rows={14} value={caption} onChange={(e) => setCaption(e.target.value)} disabled={!canEdit} />
        <p className="text-[11.5px] text-[#667085] mt-1.5">On Instagram, links become “link in bio” and Instagram hashtags are added — see the Instagram preview on the left.{post.status === 'posted' && post.postId ? ' Saving changes the Facebook caption; Instagram captions can’t be changed after posting.' : ''}</p>
      </div>

      {editable && (
        <div className="rounded-xl p-4" style={{ background: 'linear-gradient(135deg,#FAF8FF,#F4F3FF)', border: '1px solid #E9E3FF' }}>
          <p className="text-[13px] font-semibold text-[#101828] flex items-center gap-1.5 mb-2.5"><Sparkles size={14} className="text-[#7F56D9]" /> Rewrite with AI</p>
          {!options.aiConfigured ? <p className="text-[12px] text-[#667085]">Set GEMINI_API_KEY on the server to use this.</p> : (
            <>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {options.presets?.map((p) => (
                  <button key={p.key} type="button" className="rounded-full px-2.5 py-1 text-[12px] font-medium bg-white disabled:opacity-50 hover:border-[#BDB4FE]" style={{ border: '1px solid #E4E7EC', color: '#344054' }} disabled={!!busy} onClick={() => ask(p.key)}>{p.label}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <input className="input-field text-[13px] bg-white" placeholder="Or say what you want, e.g. mention Lekki estates" value={instruction} onChange={(e) => setInstruction(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && instruction.trim() && ask()} />
                <button type="button" className="rounded-lg px-3 text-[13px] font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50" style={{ background: '#7F56D9' }} disabled={!instruction.trim() || !!busy} onClick={() => ask()}>
                  {busy === 'ai' ? <Spinner size={14} /> : <Wand2 size={14} />} Go
                </button>
              </div>
              {busy === 'ai' && <p className="text-[12px] text-[#667085] mt-2 flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" /> Writing two options…</p>}
              <div className="grid gap-2.5 mt-3 md:grid-cols-2">
                {suggestions.map((s, i) => (
                  <div key={i} className="rounded-lg p-3 bg-white flex flex-col" style={{ border: '1px solid #EAECF0' }}>
                    <p className="text-[12px] whitespace-pre-wrap text-[#344054] leading-relaxed flex-1 max-h-60 overflow-y-auto">{s}</p>
                    <button type="button" className="btn-outline text-[12px] px-2.5 py-1 rounded-lg mt-2 self-start" onClick={() => { setCaption(s); setSuggestions([]); }}>Use this</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function TopicTab({ post, options, busy, run }) {
  const [format, setFormat] = useState(post.format);
  const [topic, setTopic] = useState('');
  const topics = options.topics?.[format] || [];
  return (
    <div className="space-y-4">
      <Field label="Type of post">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {options.formats?.map((f) => {
            const [a, b] = FORMAT_GRADIENT[f] || ['#667085', '#98A2B3'];
            const on = format === f;
            return (
              <button key={f} type="button" onClick={() => { setFormat(f); setTopic(''); }} className="rounded-xl p-2.5 text-left"
                style={{ border: on ? '2px solid #7F56D9' : '1px solid #EAECF0', background: on ? '#FAF8FF' : '#fff' }}>
                <span className="block w-6 h-6 rounded-lg mb-1.5" style={{ background: `linear-gradient(135deg,${a},${b})` }} />
                <span className="text-[12px] font-semibold text-[#101828]">{FORMAT_LABEL[f]}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field label="Topic">
        <select className="input-field text-[13px]" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!topics.length}>
          <option value="">{topics.length ? (['tip', 'fun'].includes(format) ? 'A new idea' : 'Automatic') : 'The newest one'}</option>
          {topics.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </Field>
      <div className="flex items-center gap-3">
        <button type="button" className="btn-primary text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50" disabled={!!busy}
          onClick={() => run('topic', () => socialAPI.redraw(post._id, { format, topic: topic || undefined, keepWords: false }), 'Redrawing with the new topic')}>
          {busy === 'topic' ? <Spinner size={14} /> : <Shuffle size={14} />} Redraw with this
        </button>
        <span className="text-[11.5px] text-[#667085]">New words and caption. Your colours and layout stay.</span>
      </div>
    </div>
  );
}

function ActivityTab({ post }) {
  const items = [
    { at: post.createdAt, icon: Sparkles, tone: '#7F56D9', text: post.slotTime ? 'Drafted for the schedule' : `One-off draft${post.editedBy ? ` by ${post.editedBy}` : ''}` },
    post.updatedAt && post.editedBy && post.slotTime && { at: post.updatedAt, icon: Palette, tone: '#ec4899', text: `Last changed by ${post.editedBy}` },
    post.renderedAt && { at: post.renderedAt, icon: post.postAs === 'video' ? Film : ImageIcon, tone: '#6366f1', text: post.postAs === 'video' ? `Picture and ${Math.round(post.media?.seconds || 12)}s Reel drawn` : 'Picture drawn' },
    post.renderStatus === 'failed' && { at: post.updatedAt, icon: AlertTriangle, tone: '#B42318', text: `Drawing failed: ${post.renderError}` },
    post.rejectedBy && { at: post.updatedAt, icon: XCircle, tone: '#475467', text: `Rejected by ${post.rejectedBy}` },
    post.instagram?.status === 'posted' && { at: post.instagram.postedAt, icon: Instagram, tone: '#d946ef', text: 'Posted to Instagram', link: post.instagram.postUrl },
    post.instagram?.status === 'failed' && { at: post.updatedAt, icon: Instagram, tone: '#B42318', text: `Instagram failed: ${post.instagram.error}` },
    post.postUrl && { at: post.postedAt, icon: Facebook, tone: '#1877F2', text: 'Posted to Facebook', link: post.postUrl },
    post.status === 'failed' && post.error && { at: post.updatedAt, icon: AlertTriangle, tone: '#B42318', text: post.error },
    post.engagement && { at: post.engagement.checkedAt, icon: Heart, tone: '#f43f5e', text: `${post.engagement.reactions ?? 0} reactions · ${post.engagement.comments ?? 0} comments · ${post.engagement.shares ?? 0} shares` },
    post.status === 'draft' && post.scheduledFor && { at: post.scheduledFor, icon: CalendarClock, tone: '#10b981', text: 'Goes out (unless you reject it)', future: true },
  ].filter(Boolean).sort((a, b) => new Date(a.at) - new Date(b.at));
  return (
    <ol className="relative ml-3">
      <span className="absolute left-[11px] top-2 bottom-2 w-px bg-[#EAECF0]" />
      {items.map((it, i) => (
        <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
          <span className="relative z-10 w-[23px] h-[23px] rounded-full flex items-center justify-center flex-shrink-0" style={{ background: it.future ? '#fff' : `${it.tone}18`, color: it.tone, border: it.future ? `1.5px dashed ${it.tone}` : 'none' }}><it.icon size={12} /></span>
          <div className="min-w-0 pt-0.5">
            <p className="text-[12.5px] text-[#101828] break-words">{it.text}{it.link && <a href={it.link} target="_blank" rel="noreferrer" className="ml-1.5 text-[#6941C6] inline-flex items-center gap-0.5">View <ExternalLink size={10} /></a>}</p>
            <p className="text-[11px] text-[#98A2B3]">{when(it.at)} · {relative(it.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ── Page ────────────────────────────────────────────────────────────
export default function SocialPost() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [options, setOptions] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('design');
  const [view, setView] = useState('live');
  useEffect(() => { if (post && !post.spec) { setView(post.postAs === 'video' ? 'reel' : 'image'); setTab('caption'); } }, [post?._id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [design, setDesign] = useState({});
  const [caption, setCaption] = useState('');
  const [, tickClock] = useState(0);

  useEffect(() => {
    Promise.all([socialAPI.get(id), socialAPI.options()])
      .then(([p, o]) => { setPost(p.data.post); setOptions(o.data); })
      .catch((e) => { if (e?.response?.status === 404) setNotFound(true); else toast.error(errMsg(e)); });
  }, [id]);

  useEffect(() => { if (post) setCaption(post.caption || ''); }, [post?.caption]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDesign({}); }, [post?.renderedAt, post?.spec]);
  useEffect(() => { const t = setInterval(() => tickClock((n) => n + 1), 30000); return () => clearInterval(t); }, []);

  // Poll while the server draws it.
  useEffect(() => {
    if (!drawing(post)) return undefined;
    const t = setInterval(() => socialAPI.get(id).then(({ data }) => { if (!drawing(data.post)) setPost(data.post); }).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [id, post?.renderStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = useCallback(async (label, fn, okMsg) => {
    setBusy(label);
    try {
      const { data } = await fn();
      if (data.post) setPost(data.post);
      if (okMsg) toast.success(okMsg);
      return data;
    } catch (e) {
      if (e?.response?.data?.post) setPost(e.response.data.post);
      toast.error(errMsg(e));
      return null;
    } finally {
      setBusy('');
    }
  }, []);

  const spec = useMemo(() => {
    const s = { ...(post?.spec || {}), ...design };
    if (design.bg === '') delete s.bg;
    return s;
  }, [post?.spec, design]);

  if (notFound) {
    return (
      <div className="glass-card p-10 text-center max-w-md mx-auto mt-10">
        <p className="font-semibold text-[#101828]">This post no longer exists</p>
        <Link to="/social" className="btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] mt-4"><ArrowLeft size={14} /> Back to Social posts</Link>
      </div>
    );
  }
  if (!post || !options) return <div className="flex justify-center py-24"><Spinner size={28} /></div>;

  const editable = ['draft', 'rejected', 'failed'].includes(post.status);
  const canEditCaption = editable || (post.status === 'posted' && post.postId);
  const captionDirty = caption.trim() !== (post.caption || '').trim();
  const designDirty = Object.keys(design).length > 0;
  const setField = (k, v) => setDesign((d) => ({ ...d, [k]: v }));
  const st = STATUS[post.status] || STATUS.draft;
  const accent = spec.accent || '#10b981';
  const [ga, gb] = FORMAT_GRADIENT[post.format] || ['#667085', '#98A2B3'];
  const available = [...(options.instagramEnabled ? ['instagram'] : []), ...(options.facebookConfigured ? ['facebook'] : [])];
  const title = `${FORMAT_LABEL[post.format] || 'Post'}${topicText(post) ? ` · ${topicText(post)}` : ''}`;

  const saveDesign = () => {
    const d = { ...design };
    if (d.bg === '') d.bg = null;
    return run('design', () => socialAPI.redraw(post._id, { design: d }), 'Design saved — redrawing');
  };
  const togglePlatform = (p) => {
    const next = post.platforms.includes(p) ? post.platforms.filter((x) => x !== p) : [...post.platforms, p];
    if (!next.length) return toast.error('Pick at least one');
    return run('platforms', () => socialAPI.platforms(post._id, next));
  };
  const publish = () => {
    if (window.confirm('Post this now? It goes public straight away.')) run('publish', () => socialAPI.publish(post._id), 'Posted');
  };

  return (
    <div className="pb-24">
      <Link to="/social" className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#475467] hover:text-[#101828] mb-3"><ArrowLeft size={14} /> Social posts</Link>

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl px-5 py-4 mb-4" style={{ background: `linear-gradient(135deg, ${st.tint[0]}, ${st.tint[1]})`, border: `1px solid ${st.border}` }}>
        <span className="absolute -right-10 -top-16 w-56 h-56 rounded-full blur-3xl opacity-50 animate-pulse" style={{ background: `${accent}55` }} />
        <span className="absolute right-40 -bottom-20 w-40 h-40 rounded-full blur-3xl opacity-40" style={{ background: `${ga}40` }} />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-white shadow-sm" style={{ background: `linear-gradient(135deg,${ga},${gb})` }}>
              {post.postAs === 'video' ? <Film size={20} /> : <ImageIcon size={20} />}
            </span>
            <div className="min-w-0">
              <h1 className="text-[19px] leading-tight font-semibold tracking-tight text-[#101828] capitalize truncate">{title}</h1>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <StatusBadge status={post.status} />
                <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11.5px] font-medium text-[#344054]" style={{ border: '1px solid #EAECF0' }}>
                  {post.postAs === 'video' ? <><Film size={11} /> Reel</> : <><ImageIcon size={11} /> Picture</>}
                </span>
                {post.platforms?.map((p) => (
                  <span key={p} className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11.5px] font-medium text-[#344054]" style={{ border: '1px solid #EAECF0' }}>
                    {p === 'instagram' ? <Instagram size={11} /> : <Facebook size={11} />}{p === 'instagram' ? 'Instagram' : 'Facebook'}
                  </span>
                ))}
                {drawing(post) && <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11.5px] font-medium text-[#6941C6]"><Loader2 size={11} className="animate-spin" /> Drawing</span>}
              </div>
              <p className="text-[12.5px] text-[#475467] mt-1.5 flex items-center gap-1.5">
                <CalendarClock size={13} />
                {post.status === 'posted'
                  ? <>Posted {when(post.postedAt)} · {relative(post.postedAt)}{post.postedBy ? ` · by ${post.postedBy}` : ''}</>
                  : post.scheduledFor ? <>{when(post.scheduledFor)} Lagos · <span className="font-semibold" style={{ color: st.tone }}>{relative(post.scheduledFor)}</span></>
                    : <>One-off draft · post it whenever you're ready</>}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {post.instagram?.postUrl && <a className="btn-outline bg-white text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" href={post.instagram.postUrl} target="_blank" rel="noreferrer"><Instagram size={14} /> View <ExternalLink size={11} /></a>}
            {post.postUrl && <a className="btn-outline bg-white text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" href={post.postUrl} target="_blank" rel="noreferrer"><Facebook size={14} /> View <ExternalLink size={11} /></a>}
            {post.status === 'posted' && post.instagram?.status !== 'posted' && options.instagramEnabled && (
              <button type="button" className="btn-outline bg-white text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('send', () => socialAPI.send(post._id, 'instagram'), 'Posted to Instagram')}><Instagram size={14} /> {post.instagram?.status === 'failed' ? 'Retry Instagram' : 'Post to Instagram'}</button>
            )}
            {['draft', 'failed'].includes(post.status) && (
              <button type="button" className="btn-outline bg-white text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('reject', () => socialAPI.reject(post._id), 'Rejected — it won’t go out')}><XCircle size={14} /> Reject</button>
            )}
            {['rejected', 'failed'].includes(post.status) && post.slotTime && new Date(post.scheduledFor) > new Date() && (
              <button type="button" className="btn-outline bg-white text-[13px] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" disabled={!!busy} onClick={() => run('restore', () => socialAPI.restore(post._id), 'Back in the schedule')}><RotateCcw size={14} /> Restore</button>
            )}
            {editable && (
              <button type="button" className="text-[13px] font-semibold px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 text-white disabled:opacity-40" style={{ background: '#101828' }}
                disabled={!!busy || captionDirty || designDirty || drawing(post) || !available.length}
                title={drawing(post) ? 'Still drawing' : captionDirty || designDirty ? 'Save your changes first' : !available.length ? 'No platform connected' : ''}
                onClick={publish}>
                {busy === 'publish' ? <Spinner size={14} /> : <Send size={14} />} Post now
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Alerts */}
      <div className="space-y-2 mb-4 empty:hidden">
        {post.renderStatus === 'failed' && (
          <Banner action={editable && <button type="button" className="btn-outline bg-white text-[12px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 flex-shrink-0" disabled={!!busy} onClick={() => run('retry', () => socialAPI.redraw(post._id, {}), 'Trying again')}><RefreshCw size={12} /> Try again</button>}>
            {post.format === 'upload' ? 'Couldn’t prepare your file' : 'Couldn’t draw this post'}: {post.renderError}
          </Banner>
        )}
        {post.status === 'failed' && post.error && <Banner>{post.error}</Banner>}
        {post.instagram?.status === 'failed' && <Banner>Instagram: {post.instagram.error}</Banner>}
        {!available.length && editable && <Banner tone="amber">No platform is connected on the server, so this can’t be posted yet.</Banner>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
        {/* Left: preview + facts */}
        <div className="space-y-3 lg:sticky lg:top-4">
          <div className="glass-card p-3">
            <Seg value={view} onChange={setView} size="sm" items={[
              { key: 'live', label: 'Live', icon: Palette, disabled: !post.spec },
              { key: 'image', label: 'Picture', icon: ImageIcon },
              { key: 'reel', label: 'Reel', icon: Film, disabled: post.postAs !== 'video' },
              { key: 'instagram', label: 'Instagram', icon: Instagram },
            ]} />
            <div className="mt-3 flex justify-center">
              {view === 'live' && post.spec && <LivePreview studioUrl={options.studioUrl} spec={spec} width={354} size={spec.size} />}
              {view === 'image' && <PostImage post={post} />}
              {view === 'reel' && <ReelView post={post} />}
              {view === 'instagram' && <div className="w-full"><InstagramPreview post={post} caption={caption} /></div>}
            </div>
            {view === 'live' && designDirty && <p className="mt-2 text-[11.5px] text-[#B54708] text-center">Showing your unsaved changes</p>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Fact icon={Clock} label={post.status === 'posted' ? 'Posted' : 'Goes out'} tone="#10b981">
              {post.status === 'posted' ? when(post.postedAt) : post.scheduledFor ? when(post.scheduledFor) : 'When you post it'}
            </Fact>
            <Fact icon={Sparkles} label="Drawn" tone="#6366f1">
              {drawing(post) ? <span className="text-[#6941C6] inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Drawing…</span>
                : post.renderStatus === 'failed' ? <span className="text-[#B42318]">Failed</span>
                  : post.renderedAt ? relative(post.renderedAt) : '—'}
            </Fact>
            <div className="col-span-2 rounded-xl p-3 bg-white" style={{ border: '1px solid #EAECF0' }}>
              <div className="text-[11px] font-medium text-[#667085] mb-2">Post as</div>
              <Seg value={post.postAs || 'image'} size="sm" onChange={(k) => k !== post.postAs && run('postAs', () => socialAPI.redraw(post._id, { postAs: k }), k === 'video' ? 'Recording the Reel — a few minutes' : 'Switched to a picture')}
                items={[{ key: 'image', label: 'Picture', icon: ImageIcon, disabled: !editable }, { key: 'video', label: 'Reel (12s video)', icon: Film, disabled: !editable }]} />
              <div className="text-[11px] font-medium text-[#667085] mt-3 mb-2">Post to</div>
              <div className="flex gap-2">
                {[['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook']].map(([k, Icon, l]) => {
                  const on = post.platforms?.includes(k);
                  const can = available.includes(k);
                  return (
                    <button key={k} type="button" disabled={!editable || !can || !!busy} onClick={() => togglePlatform(k)}
                      title={can ? '' : `${l} isn't connected on the server`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium disabled:cursor-not-allowed"
                      style={on ? { background: '#F4F3FF', color: '#5925DC', border: '1px solid #BDB4FE' } : { background: '#fff', color: can ? '#475467' : '#D0D5DD', border: '1px solid #EAECF0' }}>
                      <Icon size={13} />{l}{on && <Check size={12} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: tabs */}
        <div className="glass-card overflow-hidden">
          <div className="flex gap-1 px-3 pt-3 overflow-x-auto" style={{ borderBottom: '1px solid #EAECF0' }}>
            {[
              ['design', 'Design', Palette, editable && post.spec],
              ['caption', 'Caption', MessageSquare, true],
              ['topic', 'Topic', Shuffle, editable && post.format !== 'upload'],
              ['activity', 'Activity', History, true],
            ].filter((t) => t[3]).map(([k, l, Icon]) => (
              <button key={k} type="button" onClick={() => setTab(k)}
                className="relative inline-flex items-center gap-1.5 px-3 pb-2.5 pt-1 text-[13px] font-medium whitespace-nowrap"
                style={{ color: tab === k ? '#101828' : '#667085' }}>
                <Icon size={14} />{l}
                {k === 'design' && designDirty && <span className="w-1.5 h-1.5 rounded-full bg-[#F79009]" />}
                {k === 'caption' && captionDirty && <span className="w-1.5 h-1.5 rounded-full bg-[#F79009]" />}
                {tab === k && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full" style={{ background: '#7F56D9' }} />}
              </button>
            ))}
          </div>
          <div className="p-5">
            {tab === 'design' && editable && post.spec && (
              <>
                {post.design && Object.keys(post.design).length > 0 && !designDirty && (
                  <div className="flex items-center justify-between rounded-lg px-3 py-2 mb-4 text-[12px]" style={{ background: '#F9FAFB', border: '1px solid #EAECF0' }}>
                    <span className="text-[#475467]">This post has your own design changes.</span>
                    <button type="button" className="text-[#6941C6] font-medium" disabled={!!busy} onClick={() => run('reset', () => socialAPI.redraw(post._id, { resetDesign: true }), 'Back to the default design')}>Reset to default</button>
                  </div>
                )}
                <DesignTab options={options} spec={spec} setField={setField} />
              </>
            )}
            {(tab === 'caption' || (tab === 'design' && !(editable && post.spec))) && (
              <CaptionTab post={post} options={options} caption={caption} setCaption={setCaption} canEdit={canEditCaption} editable={editable} busy={busy} run={run} />
            )}
            {tab === 'topic' && editable && <TopicTab post={post} options={options} busy={busy} run={run} />}
            {tab === 'activity' && <ActivityTab post={post} />}
          </div>
        </div>
      </div>

      {/* Save bar */}
      {(designDirty || captionDirty) && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl pl-4 pr-2 py-2 text-white shadow-2xl animate-slide-in" style={{ background: '#101828' }}>
          <span className="w-2 h-2 rounded-full bg-[#F79009] animate-pulse" />
          <span className="text-[13px]">{designDirty && captionDirty ? 'Unsaved design and caption' : designDirty ? 'Unsaved design — the preview shows it live' : 'Unsaved caption'}</span>
          <button type="button" className="text-[13px] px-2.5 py-1.5 rounded-lg text-white/70 hover:text-white inline-flex items-center gap-1" onClick={() => { setDesign({}); setCaption(post.caption || ''); }}><Undo2 size={13} /> Discard</button>
          {captionDirty && (
            <button type="button" className="text-[13px] font-semibold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center gap-1.5" disabled={!!busy}
              onClick={() => run('save', () => socialAPI.caption(post._id, caption.trim()), 'Caption saved')}>
              {busy === 'save' ? <Spinner size={13} /> : <Save size={13} />} Save caption
            </button>
          )}
          {designDirty && (
            <button type="button" className="text-[13px] font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" style={{ background: '#7F56D9' }} disabled={!!busy} onClick={saveDesign}>
              {busy === 'design' ? <Spinner size={13} /> : <CheckCircle2 size={13} />} Save design
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ReelView({ post }) {
  const { url } = useBlob(post, 'video');
  if (!post.hasVideo) {
    return (
      <div className="w-full rounded-lg flex flex-col items-center justify-center gap-2 text-[12px] text-[#667085] text-center px-6" style={{ aspectRatio: '9 / 16', background: '#F2F4F7' }}>
        {drawing(post) ? <><Loader2 size={20} className="animate-spin text-[#7F56D9]" />Recording the Reel — a few minutes</> : <><Film size={20} />No Reel yet</>}
      </div>
    );
  }
  return url ? <video src={url} controls autoPlay muted loop playsInline className="w-full rounded-lg bg-black" style={{ aspectRatio: '9 / 16' }} /> : <Spinner size={20} />;
}
