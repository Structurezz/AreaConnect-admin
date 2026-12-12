import { useEffect, useState } from 'react';
import {
  X, Monitor, Smartphone, Tablet, FileText, Clock, Users, ExternalLink, Fingerprint, Gauge, MousePointerClick,
  Rocket, UserPlus, CalendarCheck, Mail, Tag, BookOpen, Store, MessageCircle, Phone, Globe2, Search, Send, ShieldAlert,
} from 'lucide-react';
import { visitorsAPI } from '../../api';
import Spinner from '../ui/Spinner';
import {
  CHANNEL_TONE, SITE, SITE_TYPE_LABEL, countryName, dateTime, dur, flag, languageName, nf, secs, shortId, timeOnly, dateOnly, errMsg,
} from './visitorUtils';

export function DeviceIcon({ type, size = 13 }) {
  return type === 'mobile' ? <Smartphone size={size} /> : type === 'tablet' ? <Tablet size={size} /> : <Monitor size={size} />;
}

export function ChannelBadge({ channel }) {
  return (
    <span className={`inline-flex px-2 py-px rounded-full border text-[10.5px] font-semibold whitespace-nowrap ${CHANNEL_TONE[channel || 'Direct'] || CHANNEL_TONE.Direct}`}>
      {channel || 'Direct'}
    </span>
  );
}

export const EVENT_UI = {
  cta_click: { label: 'Clicked a CTA', verb: 'clicked', icon: <MousePointerClick size={13} />, tone: 'bg-pink-100 text-pink-700' },
  get_started_start: { label: 'Picked a site type', verb: 'picked site type', icon: <Rocket size={13} />, tone: 'bg-orange-100 text-orange-700' },
  get_started_submit: { label: 'Continued to sign-up', verb: 'went to sign up', icon: <UserPlus size={13} />, tone: 'bg-emerald-100 text-emerald-700' },
  demo_booked: { label: 'Booked a demo', verb: 'booked a demo', icon: <CalendarCheck size={13} />, tone: 'bg-indigo-100 text-indigo-700' },
  contact_submit: { label: 'Sent the contact form', verb: 'sent the contact form', icon: <Send size={13} />, tone: 'bg-teal-100 text-teal-700' },
  pricing_plan_click: { label: 'Chose a plan', verb: 'chose plan', icon: <Tag size={13} />, tone: 'bg-amber-100 text-amber-700' },
  blog_read: { label: 'Read an article', verb: 'read', icon: <BookOpen size={13} />, tone: 'bg-violet-100 text-violet-700' },
  app_store_click: { label: 'Opened an app store', verb: 'opened', icon: <Store size={13} />, tone: 'bg-sky-100 text-sky-700' },
  whatsapp_click: { label: 'Opened WhatsApp', verb: 'opened WhatsApp', icon: <MessageCircle size={13} />, tone: 'bg-green-100 text-green-700' },
  email_click: { label: 'Clicked an email link', verb: 'clicked email', icon: <Mail size={13} />, tone: 'bg-slate-100 text-slate-600' },
  phone_click: { label: 'Clicked a phone number', verb: 'clicked phone', icon: <Phone size={13} />, tone: 'bg-slate-100 text-slate-600' },
  outbound_click: { label: 'Left for another site', verb: 'left for', icon: <Globe2 size={13} />, tone: 'bg-slate-100 text-slate-600' },
  newsletter_subscribe: { label: 'Subscribed to the blog', verb: 'subscribed', icon: <Mail size={13} />, tone: 'bg-teal-100 text-teal-700' },
  search: { label: 'Searched', verb: 'searched for', icon: <Search size={13} />, tone: 'bg-violet-100 text-violet-700' },
};

export const eventLabel = (e) => (e?.name === 'get_started_start' || e?.name === 'get_started_submit' ? SITE_TYPE_LABEL[e.label] || e.label : e?.label);

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[10.5px] font-semibold text-[#98A2B3] uppercase tracking-wider">{label}</p>
      <div className="text-[12px] text-[#101828] mt-0.5 break-words">{children || '—'}</div>
    </div>
  );
}

function Panel({ title, icon, action, children }) {
  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3.5 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[#059669]">{icon}</span>
          <h4 className="text-[13px] font-semibold text-[#101828]">{title}</h4>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export default function SessionDrawer({ sessionId, onClose, onOpenSession, onVisitorSessions }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    visitorsAPI.session(sessionId)
      .then((r) => { if (!cancelled) setData(r); })
      .catch((e) => { if (!cancelled) setError(errMsg(e) || "Couldn't load this session"); });
    return () => { cancelled = true; };
  }, [sessionId]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const s = data?.session;
  const v = data?.visitor;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="overlay-backdrop" onClick={onClose} />
      <div className="relative w-full max-w-2xl h-full bg-[#F6F7F9] shadow-2xl overflow-y-auto animate-slide-in-right">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E4E7EC] px-5 py-3 flex items-center justify-between">
          <p className="text-[14px] font-semibold text-[#101828]">Session journey</p>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"><X size={16} /></button>
        </div>

        {error ? (
          <p className="p-6 text-[13px] text-red-600">{error}</p>
        ) : !data || !s || !v ? (
          <div className="p-5"><Spinner size={28} /></div>
        ) : (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Who */}
            <div className="glass-card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 bg-emerald-50 text-emerald-700">
                    {data.bookings?.[0] ? <span className="font-bold text-[13px]">{(data.bookings[0].name || '?').slice(0, 2).toUpperCase()}</span> : <Fingerprint size={20} />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#101828] truncate">
                      {data.bookings?.[0]?.name || `${s.legacy ? 'Visitor' : 'Anonymous visitor'} ${shortId(s.visitorId)}`}
                    </p>
                    {data.bookings?.[0]?.email && <p className="text-[12px] text-[#475467] truncate">{data.bookings[0].email}{data.bookings[0].company ? ` · ${data.bookings[0].company}` : ''}</p>}
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {s.live && <span className="badge badge-green"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />Online now</span>}
                      {s.legacy
                        ? <span className="badge badge-gray" title="Recorded by the original beacon: no time on page, scroll or events">Old beacon</span>
                        : <span className={`badge ${s.isNew ? 'badge-yellow' : 'badge-purple'}`}>{s.isNew ? 'New visitor' : 'Returning visitor'}</span>}
                      <ChannelBadge channel={s.channel} />
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[20px] font-semibold text-[#101828] tabular-nums">{dur(s.durationMs)}</p>
                  <p className="text-[11px] text-[#98A2B3]">{nf(s.pageviews)} page{s.pageviews === 1 ? '' : 's'} · {dateTime(s.start)}</p>
                </div>
              </div>

              {/* What they did */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 mt-4">
                {[
                  ['CTA clicks', s.counts.ctas, 'cta_click'],
                  ['Plan clicks', s.counts.plans, 'pricing_plan_click'],
                  ['Site picks', s.counts.gsStarts, 'get_started_start'],
                  ['Sign-ups', s.counts.signUps, 'get_started_submit'],
                  ['Demos', s.counts.demos, 'demo_booked'],
                  ['Contact', s.counts.contacts, 'contact_submit'],
                  ['Blog reads', s.counts.blogReads, 'blog_read'],
                  ['Outbound', s.counts.outbound, 'outbound_click'],
                ].map(([l, n, ev]) => (
                  <div key={l} className={`rounded-lg p-1.5 text-center ${n ? EVENT_UI[ev].tone : 'bg-[#F9FAFB] text-[#98A2B3]'}`}>
                    <p className="text-[13px] font-bold tabular-nums">{nf(n)}</p>
                    <p className="text-[9.5px] leading-tight">{l}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-[#F2F4F7]">
                <Fact label="Location">
                  {flag(s.country)} {s.geo?.city ? `${s.geo.city}, ` : ''}{countryName(s.country)}
                  {s.geo && (s.geo.proxy || s.geo.hosting) && <span className="ml-1 badge badge-yellow" title={`IP belongs to ${s.geo.isp || 'a VPN/datacenter'} — country taken from the device timezone`}><ShieldAlert size={10} />VPN</span>}
                  {s.tz ? <span className="text-[#98A2B3]"> · {s.tz}</span> : null}
                </Fact>
                <Fact label="Device">
                  <span className="inline-flex items-center gap-1 capitalize"><DeviceIcon type={s.device?.type} />{s.device?.type}</span>
                  {s.device?.model ? ` · ${s.device.model}` : ''}
                </Fact>
                <Fact label="System">{[s.device?.os, s.device?.osVersion].filter(Boolean).join(' ')} · {[s.device?.browser, s.device?.browserVersion].filter(Boolean).join(' ')}</Fact>
                <Fact label="Screen / window">
                  {s.screen?.w ? `${s.screen.w} × ${s.screen.h}` : null}
                  {s.viewport?.w ? <span className="text-[#98A2B3]"> · window {s.viewport.w} × {s.viewport.h}</span> : null}
                  {s.dpr ? <span className="text-[#98A2B3]"> · {s.dpr}x</span> : null}
                </Fact>
                <Fact label="Network">{[s.net ? s.net.toUpperCase() : '', s.geo?.isp].filter(Boolean).join(' · ')}</Fact>
                <Fact label="Page speed">{s.loadMs ? <>{secs(s.loadMs)} load{s.ttfbMs ? <span className="text-[#98A2B3]"> · {secs(s.ttfbMs)} first byte</span> : null}</> : null}</Fact>
                <Fact label="Language">{s.lang ? `${languageName(s.lang)} (${s.lang})` : null}</Fact>
                <Fact label="Network ID"><span className="font-mono text-[11px]" title="Salted hash of the IP address — the IP itself is never stored">{s.ipHash ? s.ipHash.slice(0, 12) : null}</span></Fact>
                <Fact label="Landing page">{s.landing}</Fact>
                <Fact label="Referrer">{s.referrer ? (/^https?:/.test(s.referrer) ? <a href={s.referrer} target="_blank" rel="noreferrer" className="text-[#059669] hover:underline break-all">{s.referrer}</a> : s.referrer) : 'Direct / none'}</Fact>
                {(s.utm?.source || s.utm?.campaign) && (
                  <Fact label="Campaign (UTM)">
                    {[s.utm?.source, s.utm?.medium, s.utm?.campaign].filter(Boolean).join(' / ')}
                    {s.utm?.term && <span className="text-[#98A2B3]"> · term: {s.utm.term}</span>}
                    {s.utm?.content && <span className="text-[#98A2B3]"> · content: {s.utm.content}</span>}
                  </Fact>
                )}
                <Fact label="Session ID"><span className="font-mono text-[11px]">{s.sessionId}</span></Fact>
              </div>
              {s.userAgent && <p className="mt-4 text-[10px] text-[#98A2B3] font-mono break-all">{s.userAgent}</p>}
            </div>

            {/* Demo bookings made in this session */}
            {data.bookings?.length > 0 && (
              <Panel title="Demo booking" icon={<CalendarCheck size={14} />}>
                <div className="divide-y divide-[#F2F4F7]">
                  {data.bookings.map((b) => (
                    <div key={b._id} className="py-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Fact label="Name">{b.name}</Fact>
                      <Fact label="Email"><a href={`mailto:${b.email}`} className="text-[#059669] hover:underline">{b.email}</a></Fact>
                      <Fact label="Organisation">{b.company}{b.phone ? <span className="text-[#98A2B3]"> · {b.phone}</span> : null}</Fact>
                      <Fact label="Call">{dateTime(b.start)} WAT · <span className={b.status === 'booked' ? 'text-emerald-700' : 'text-[#98A2B3]'}>{b.status}</span></Fact>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            {/* Journey */}
            <Panel title="Journey" icon={<Clock size={14} />}>
              <ol className="relative border-l-2 border-[#F2F4F7] ml-2 space-y-4">
                {data.timeline.map((t, i) => {
                  if (t.kind === 'event' && t.event) {
                    const ui = EVENT_UI[t.event.name] || { label: t.event.name, icon: <FileText size={13} />, tone: 'bg-slate-100 text-slate-600' };
                    const label = eventLabel(t.event);
                    return (
                      <li key={t._id} className="pl-5 relative">
                        <span className={`absolute -left-[13px] top-0 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white ${ui.tone}`}>{ui.icon}</span>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-[12px] font-semibold text-[#101828]">{ui.label}</p>
                          <span className="text-[10.5px] text-[#98A2B3]">{timeOnly(t.timestamp)}</span>
                        </div>
                        <p className="text-[11.5px] text-[#475467] break-all">
                          {t.event.name === 'search' ? `“${label}”` : label}
                          {t.event.target && t.event.target !== label ? <span className="text-[#98A2B3]"> → {t.event.target}</span> : null}
                        </p>
                      </li>
                    );
                  }
                  // Time on page: heartbeat-measured, else the gap to the next pageview.
                  const next = data.timeline.slice(i + 1).find((n) => n.kind === 'pageview');
                  const onPage = t.durationMs || (next ? new Date(next.timestamp).getTime() - new Date(t.timestamp).getTime() : 0);
                  return (
                    <li key={t._id} className="pl-5 relative">
                      <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#059669] ring-4 ring-white flex items-center justify-center text-[8px] font-bold text-white">{t.seq ?? ''}</span>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <a href={`${SITE}${t.path}`} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-[#101828] hover:text-[#059669] inline-flex items-center gap-1 min-w-0 break-all">
                          {t.path} <ExternalLink size={10} className="flex-shrink-0 text-[#D0D5DD]" />
                        </a>
                        <span className="text-[10.5px] text-[#98A2B3]">{timeOnly(t.timestamp)}</span>
                      </div>
                      {t.title && <p className="text-[11.5px] text-[#475467] truncate">{t.title}</p>}
                      <div className="flex items-center gap-3 mt-1 text-[10.5px] text-[#98A2B3] flex-wrap">
                        <span>{onPage ? `${dur(onPage)} on page` : 'time not recorded'}</span>
                        {!s.legacy && (
                          <span className="flex items-center gap-1">
                            scrolled
                            <span className="w-16 h-1.5 rounded-full bg-[#F2F4F7] overflow-hidden inline-block"><span className="block h-full bg-[#059669]" style={{ width: `${t.scrollPct}%` }} /></span>
                            {t.scrollPct}%
                          </span>
                        )}
                        {t.loadMs ? <span className="inline-flex items-center gap-1"><Gauge size={10} />loaded in {secs(t.loadMs)}</span> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Panel>

            {/* Visitor history */}
            <Panel title="This visitor over time" icon={<Users size={14} />}
              action={<button onClick={() => onVisitorSessions(v.visitorId)} className="text-[12px] font-semibold text-[#059669] hover:underline">All sessions →</button>}>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-4">
                {[
                  ['First seen', dateOnly(v.firstSeen)],
                  ['Last seen', dateOnly(v.lastSeen)],
                  ['Sessions', nf(v.sessions)],
                  ['Pageviews', nf(v.pageviews)],
                  ['Time on site', dur(v.timeMs)],
                  ['CTA clicks', nf(v.ctas)],
                  ['Blog reads', nf(v.blogReads)],
                  ['Sign-ups · demos', `${nf(v.signUps)} · ${nf(v.demos)}`],
                ].map(([l, val]) => (
                  <div key={l} className="bg-[#F9FAFB] rounded-lg p-2.5">
                    <p className="text-[10.5px] text-[#98A2B3]">{l}</p>
                    <p className="text-[12px] font-semibold text-[#101828] mt-0.5">{val}</p>
                  </div>
                ))}
              </div>
              {(v.networks > 1 || v.devices.length > 1 || v.countries.length > 1) && (
                <p className="text-[11.5px] text-[#98A2B3] mb-3">
                  {v.networks > 1 && <>Seen from {v.networks} networks. </>}
                  {v.devices.length > 1 && <>Devices: {v.devices.join(', ')}. </>}
                  {v.countries.length > 1 && <>Countries: {v.countries.map((x) => countryName(x)).join(', ')}.</>}
                  {v.cities.length > 1 && <> Cities: {v.cities.join(', ')}.</>}
                </p>
              )}
              <div className="divide-y divide-[#F2F4F7]">
                {v.history.map((h) => (
                  <button key={h.sessionId} onClick={() => h.sessionId !== s.sessionId && onOpenSession(h.sessionId)}
                    className={`w-full flex items-center gap-3 py-2 text-left ${h.sessionId === s.sessionId ? 'opacity-60 cursor-default' : 'hover:bg-[#F9FAFB]'}`}>
                    <span className="text-[#98A2B3]"><DeviceIcon type={h.device?.type} /></span>
                    <span className="text-[12px] text-[#344054] w-28 flex-shrink-0">{dateTime(h.start)}</span>
                    <span className="text-[12px] text-[#475467] truncate flex-1">{h.landing}{h.exit && h.exit !== h.landing ? ` → ${h.exit}` : ''}</span>
                    <ChannelBadge channel={h.channel} />
                    <span className="text-[11px] text-[#475467] w-20 text-right flex-shrink-0 tabular-nums">{nf(h.pageviews)}p · {dur(h.durationMs)}</span>
                  </button>
                ))}
              </div>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
