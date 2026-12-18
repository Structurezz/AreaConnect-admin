import api from './axios';

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getMe: () => api.get('/auth/me'),
  refresh: () => api.post('/auth/refresh'),
};

// Estates
export const estateAPI = {
  create: (data) => api.post('/estates', data),
  getAll: () => api.get('/estates'),
  getOverview: () => api.get('/estates/overview'),
  getOne: (id) => api.get(`/estates/${id}`),
  update: (id, data) => api.patch(`/estates/${id}`, data),
  getDetail: (id) => api.get(`/estates/${id}/detail`),
  getStats: () => api.get('/estates/stats'),
  geocodePreview: (params) => api.get('/estates/geocode-preview', { params }),
};

// Admin onboarding (wizard, bulk import, invitations, portfolios)
export const onboardingAPI = {
  summary:      ()       => api.get('/admin/onboarding/summary'),
  managers:     (params) => api.get('/admin/onboarding/managers', { params }),
  estate:       (data)   => api.post('/admin/onboarding/estate', data),
  bulk:         (data)   => api.post('/admin/onboarding/bulk', data),
  portfolio:    (data)   => api.post('/admin/onboarding/portfolio', data),
  invites:      ()       => api.get('/admin/onboarding/invites'),
  invite:       (data)   => api.post('/admin/onboarding/invites', data),
  resendInvite: (id)     => api.post(`/admin/onboarding/invites/${id}/resend`),
  revokeInvite: (id)     => api.delete(`/admin/onboarding/invites/${id}`),
};

// Admin security (platform-wide) — scorecards, alert actions, safety notices
export const securityAPI = {
  overview:    (days) => api.get('/admin/security/overview', { params: { days } }),
  acknowledge: (id)   => api.patch(`/admin/security/alerts/${id}/acknowledge`),
  resolve:     (id)   => api.patch(`/admin/security/alerts/${id}/resolve`),
  notice:      (data) => api.post('/admin/security/notice', data),
};

// Visitors
export const visitorAPI = {
  getAll: (params) => api.get('/visitors', { params }),
  getOne: (id) => api.get(`/visitors/${id}`),
  preRegister: (data) => api.post('/visitors', data),
  verify: (code) => api.get(`/visitors/verify/${code}`),
  checkIn: (id) => api.patch(`/visitors/${id}/checkin`),
  checkOut: (id) => api.patch(`/visitors/${id}/checkout`),
  blacklist: (id) => api.patch(`/visitors/${id}/blacklist`),
};

// Residents
export const residentAPI = {
  getAll: (params) => api.get('/residents', { params }),
  invite: (data) => api.post('/residents/invite', data),
  add: (data) => api.post('/residents', data),
  suspend: (id) => api.patch(`/residents/${id}/suspend`),
  activate: (id) => api.patch(`/residents/${id}/activate`),
  assignUnit: (id, unitId) => api.patch(`/residents/${id}/assign-unit`, { unitId }),
};

// Units
export const unitAPI = {
  getAll: (params) => api.get('/units', { params }),
  create: (data) => api.post('/units', data),
  update: (id, data) => api.patch(`/units/${id}`, data),
  delete: (id) => api.delete(`/units/${id}`),
};

// Announcements
export const announcementAPI = {
  getAll: (params) => api.get('/announcements', { params }),
  create: (formData) => api.post('/announcements', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  update: (id, data) => api.patch(`/announcements/${id}`, data),
  delete: (id) => api.delete(`/announcements/${id}`),
  markRead: (id) => api.post(`/announcements/${id}/read`),
};

// Marketplace
export const marketplaceAPI = {
  getAll: (params) => api.get('/marketplace', { params }),
  getOne: (id) => api.get(`/marketplace/${id}`),
  create: (formData) => api.post('/marketplace', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  update: (id, data) => api.patch(`/marketplace/${id}`, data),
  delete: (id) => api.delete(`/marketplace/${id}`),
};

// Messages
export const messageAPI = {
  getGroup: (params) => api.get('/messages/group', { params }),
  getDM: (userId) => api.get(`/messages/dm/${userId}`),
  getConversations: () => api.get('/messages/conversations'),
  getUnread: () => api.get('/messages/unread'),
  send: (data) => api.post('/messages', data),
};

// Users (admin)
export const userAPI = {
  getAll: (params) => api.get('/users', { params }),
  getStats: ()     => api.get('/users/stats'),
  create: (data)   => api.post('/users', data),
  update: (id, data) => api.patch(`/users/${id}`, data),
  resetPassword: (id) => api.post(`/users/${id}/reset-password`),
  bulk: (data)        => api.post('/users/bulk', data),
  detail: (id)        => api.get(`/users/${id}/detail`),
};

// Admin platform analytics
export const adminAPI = {
  getPlatformStats: () => api.get('/estates/platform-stats'),
};

// Resident Lounge default tracks (super admin). PodcastStudio reads getAll
// to pick a background track for the show mixer.
export const defaultTrackAPI = {
  getAll:  ()           => api.get('/lounge/defaults'),
  create:  (data)       => api.post('/lounge/defaults', data),
  update:  (id, data)   => api.patch(`/lounge/defaults/${id}`, data),
  delete:  (id)         => api.delete(`/lounge/defaults/${id}`),
  reseed:  ()           => api.post('/lounge/defaults/reseed'),
};

// Plans & Subscriptions (admin)
export const planAPI = {
  getAll: () => api.get('/plans'),
  create: (data) => api.post('/plans', data),
  update: (id, data) => api.put(`/plans/${id}`, data),
  delete: (id) => api.delete(`/plans/${id}`),
  getSectorPricing: () => api.get('/plans/sector-pricing'),
  updateSectorPricing: (sectors) => api.put('/plans/sector-pricing', { sectors }),
  getSubscriptions: () => api.get('/plans/subscriptions'),
  getSubscriptionStats: () => api.get('/plans/subscriptions/stats'),
  assign: (data) => api.post('/plans/subscriptions', data),
  updateSubscription: (id, data) => api.patch(`/plans/subscriptions/${id}`, data),
  // Comp / promo override — give an estate free access to any plan
  grantComp:  (data)     => api.post('/plans/subscriptions/comp', data),
  revokeComp: (estateId) => api.delete(`/plans/subscriptions/comp/${estateId}`),
  getUpcomingRenewals: (params) => api.get('/plans/renewals/upcoming', { params }),
  getFailedRenewals:   ()        => api.get('/plans/renewals/failed'),
};

// Landing-site visitor analytics
export const analyticsAPI = {
  getStats:  (params = {}) => api.get('/analytics/visitors/stats', { params }),
  getPeople: (params = {}) => api.get('/analytics/visitors/people', { params }),
  getRecent: (params = {}) => api.get('/analytics/visitors/recent', { params }),
};

// Landing-site visitor analytics (Visitor insights page). `query` is a
// URLSearchParams string: range=7d | from=…&to=… plus session filters.
export const visitorsAPI = {
  overview: (query) => api.get(`/admin/visitors/overview?${query}`).then((r) => r.data),
  live:     ()      => api.get('/admin/visitors/live').then((r) => r.data),
  sessions: (query) => api.get(`/admin/visitors/sessions?${query}`).then((r) => r.data),
  session:  (id)    => api.get(`/admin/visitors/sessions/${encodeURIComponent(id)}`).then((r) => r.data),
};

// Pitch deck & prospects
export const pitchAPI = {
  getProspects: (params) => api.get('/pitch/prospects', { params }),
  getStats:     ()       => api.get('/pitch/prospects/stats'),
  updateProspect: (id, data) => api.patch(`/pitch/prospects/${id}`, data),
  deleteProspect: (id)       => api.delete(`/pitch/prospects/${id}`),
  seed:         ()       => api.post('/pitch/prospects/seed'),
  sendEmails:   (data)   => api.post('/pitch/prospects/email', data),
  generate:     (data)   => api.post('/pitch/prospects/generate', data),
  searchOptions: ()      => api.get('/pitch/prospects/search-options'),
};

// Alerts
export const alertAPI = {
  getAll:    (params) => api.get('/alerts', { params }),
  // Super admin — platform-wide alerts across every estate
  listAdmin: (params) => api.get('/alerts/platform-all', { params }),
  create: (data) => api.post('/alerts', data),
  acknowledge: (id) => api.patch(`/alerts/${id}/acknowledge`),
  resolve: (id) => api.patch(`/alerts/${id}/resolve`),
  broadcast: (data) => api.post('/alerts/broadcast', data),
};

// Admin — platform-wide payments / Paystack ledger / reconcile / attach
export const adminPaymentAPI = {
  list:            (params) => api.get('/admin/payments', { params }),
  stats:           ()        => api.get('/admin/payments/stats'),
  paystackLedger:  (params) => api.get('/admin/payments/paystack/ledger', { params }),
  reconcile:       (reference) => api.post(`/admin/payments/reconcile/${reference}`),
  attach:          (data)   => api.post('/admin/payments/paystack/attach', data),
  get:             (id)     => api.get(`/admin/payments/${id}`),
  paystackGet:     (ref)    => api.get(`/admin/payments/paystack/${encodeURIComponent(ref)}`),
};

// Password-reset requests — admins can review across all estates by listing
// per estate from /auth/password-resets. We hit the all-estates path via
// an admin-only aggregator (defined inline below).
export const passwordResetAPI = {
  listPending: () => api.get('/auth/password-resets/pending-all'),
  approve: (id) => api.post(`/auth/password-resets/${id}/approve-admin`),
  deny:    (id, data) => api.post(`/auth/password-resets/${id}/deny-admin`, data || {}),
};

// Podcast — full admin control
export const podcastAPI = {
  listShows:    (params) => api.get('/podcast/shows', { params }),
  getShow:      (id) => api.get(`/podcast/shows/${id}`),
  createShow:   (data) => api.post('/podcast/shows', data),
  updateShow:   (id, data) => api.patch(`/podcast/shows/${id}`, data),
  deleteShow:   (id) => api.delete(`/podcast/shows/${id}`),
  duplicateShow:(id) => api.post(`/podcast/shows/${id}/duplicate`),
  remind:       (id, data) => api.post(`/podcast/shows/${id}/remind`, data || {}),
  goLive:       (id) => api.post(`/podcast/shows/${id}/go-live`),
  endLive:      (id, data) => api.post(`/podcast/shows/${id}/end`, data),
  invite:       (id, data) => api.post(`/podcast/shows/${id}/invite`, data),
  revokeInvite: (id, inviteId) => api.post(`/podcast/shows/${id}/invites/${inviteId}/revoke`),
  resendInvite: (id, inviteId) => api.post(`/podcast/shows/${id}/invites/${inviteId}/resend`),
  getLive:      () => api.get('/podcast/live'),
  getUpcoming:  () => api.get('/podcast/upcoming'),
  listEpisodes: () => api.get('/podcast/episodes'),
  // Admin hub
  stats:        () => api.get('/podcast/admin/stats'),
  people:       (params) => api.get('/podcast/admin/people', { params }),
  estates:      () => api.get('/podcast/admin/estates'),
  guests:       () => api.get('/podcast/admin/guests'),
  adminEpisodes:(params) => api.get('/podcast/admin/episodes', { params }),
  createEpisode:(data) => api.post('/podcast/admin/episodes', data),
  updateEpisode:(id, data) => api.patch(`/podcast/admin/episodes/${id}`, data),
  deleteEpisode:(id) => api.delete(`/podcast/admin/episodes/${id}`),
  upload:       (file, onProgress) => { const f = new FormData(); f.append('file', file); return api.post('/podcast/admin/upload', f, { onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0) }); },
};

// Admin — manager withdrawal requests
export const withdrawalAPI = {
  list:            (params) => api.get('/admin/withdrawals', { params }),
  balance:         ()       => api.get('/admin/withdrawals/balance'),
  markPaid:        (id, data) => api.post(`/admin/withdrawals/${id}/mark-paid`, data || {}),
  processPaystack: (id)       => api.post(`/admin/withdrawals/${id}/process`),
  reject:          (id, data) => api.post(`/admin/withdrawals/${id}/reject`, data || {}),
  finalizeOtp:     (id, otp)  => api.post(`/admin/withdrawals/${id}/finalize-otp`, { otp }),
  resendOtp:       (id)       => api.post(`/admin/withdrawals/${id}/resend-otp`),
  sync:            (id)       => api.post(`/admin/withdrawals/${id}/sync`),
};

// Marketplace — commission revenue, escrow, seller payouts
export const marketplaceAdminAPI = {
  summary:     (days) => api.get('/admin/marketplace/summary', { params: { days } }),
  orders:      (params) => api.get('/admin/marketplace/orders', { params }),
  retryRefund: (id) => api.post(`/admin/marketplace/orders/${id}/retry-refund`),
};

// Campaigns
export const campaignAPI = {
  list:      (params) => api.get('/campaigns', { params }),
  get:       (id)     => api.get(`/campaigns/${id}`),
  create:    (data)   => api.post('/campaigns', data),
  update:    (id, d)  => api.patch(`/campaigns/${id}`, d),
  setStatus: (id, s)  => api.patch(`/campaigns/${id}/status`, { status: s }),
  remove:    (id)     => api.delete(`/campaigns/${id}`),
  sendEmail: (id)     => api.post(`/campaigns/${id}/send-email`),
  generateEmail: (payload) => api.post('/campaigns/generate-email', payload),
  overview:  (days)   => api.get('/campaigns/overview', { params: { days } }),
  estimate:  (audience) => api.post('/campaigns/estimate', { audience }),
  stats:     (id)     => api.get(`/campaigns/${id}/stats`),
  duplicate: (id)     => api.post(`/campaigns/${id}/duplicate`),
  testEmail: (id, to) => api.post(`/campaigns/${id}/test-email`, { to }),
  sendPush:  (id)     => api.post(`/campaigns/${id}/send-push`),
};

// Calls — AreaConnector admins call estate managers / guards (free). Admins
// aren't in an estate, so they use the /calls/admin routes.
export const callAPI = {
  directory: () => api.get('/calls/admin/directory'),
  history:   () => api.get('/calls/admin/history'),
  start:     (calleeId) => api.post('/calls/admin', { calleeId }),
  cancel:    (id) => api.post(`/calls/admin/${id}/cancel`),
  end:       (id) => api.post(`/calls/admin/${id}/end`),
  // Admins don't receive calls; kept so the shared call engine has them.
  answer:    (id) => api.post(`/calls/admin/${id}/end`),
  decline:   (id) => api.post(`/calls/admin/${id}/end`),
};

// Bonus call credits ("airtime") granted by AreaConnector admins
export const creditAdminAPI = {
  searchUsers: (q) => api.get('/admin/credits/users', { params: { q } }),
  estates:     () => api.get('/admin/credits/estates'),
  grants:      () => api.get('/admin/credits/grants'),
  grant:       (payload) => api.post('/admin/credits/grant', payload),
};

// Social posts (Facebook / Instagram) — drafts, review queue, history
export const aiTeamAPI = {
  overview:  ()                 => api.get('/ai-team/overview'),
  activity:  (params = {})      => api.get('/ai-team/activity', { params }),
  tasks:     (params = {})      => api.get('/ai-team/tasks', { params }),
  task:      (id)               => api.get(`/ai-team/tasks/${id}`),
  editTask:  (id, data)         => api.patch(`/ai-team/tasks/${id}`, data),
  approve:   (id)               => api.post(`/ai-team/tasks/${id}/approve`),
  reject:    (id)               => api.post(`/ai-team/tasks/${id}/reject`),
  run:       (agent, job, input) => api.post('/ai-team/run', { agent, job, input }),
  instruct:  (data)             => api.post('/ai-team/instruct', data),
  assign:    (data)             => api.post('/ai-team/assign', data, { timeout: 90_000 }),
  reports:   (params = {})      => api.get('/ai-team/reports', { params }),
  meeting:   (kind)             => api.post(`/ai-team/meetings/${kind}`),
  settings:  (data)             => api.patch('/ai-team/settings', data),
  emails:    (params = {})      => api.get('/ai-team/emails', { params }),
  emailPreview: (task, key)     => api.get('/ai-team/emails/preview', { params: { task, key } }),
  department: (key)             => api.get(`/ai-team/departments/${key}`),
  subCreate: (data)             => api.post('/ai-team/subagents', data),
  subUpdate: (id, data)         => api.patch(`/ai-team/subagents/${id}`, data),
  subDelete: (id)               => api.delete(`/ai-team/subagents/${id}`),
  subRun:    (id)               => api.post(`/ai-team/subagents/${id}/run`),
  comments:  (params = {})      => api.get('/ai-team/comments', { params }),
  replyComment: (id, text)      => api.post(`/ai-team/comments/${id}/reply`, { text }),
  skipComment: (id)             => api.post(`/ai-team/comments/${id}/skip`),
  memory:    ()                 => api.get('/ai-team/memory'),
  remember:  (text, agent)      => api.post('/ai-team/memory', { text, agent }),
  forget:    (index)            => api.delete(`/ai-team/memory/${index}`),
  calls:     ()                 => api.get('/ai-team/calls'),
  call:      (id)               => api.get(`/ai-team/calls/${id}`),
  joinCall:  (fresh = false, members, topic) => api.post('/ai-team/calls', { fresh, members, topic }, { timeout: 90_000 }),
  callDebate: (id, topic)       => api.post(`/ai-team/calls/${id}/debate`, { topic }, { timeout: 120_000 }),
  callSay:   (id, text, to)     => api.post(`/ai-team/calls/${id}/say`, { text, to }, { timeout: 150_000 }),
  callAction: (id, pid, start)  => api.post(`/ai-team/calls/${id}/proposals/${pid}`, { start }),
  endCall:   (id, quiet = false) => api.post(`/ai-team/calls/${id}/end`, { quiet }, { timeout: 30_000 }),
  resumeCall: (id)              => api.post(`/ai-team/calls/${id}/resume`, {}, { timeout: 90_000 }),
  ringing:   ()                 => api.get('/ai-team/calls/ringing'),
  answerCall: (id)              => api.post(`/ai-team/calls/${id}/answer`),
  declineCall: (id)             => api.post(`/ai-team/calls/${id}/decline`),
  // One line in the agent's own voice (made on the server) → audio/wav blob.
  callVoice: (agent, text, signal) => api.post('/ai-team/calls/voice', { agent, text }, { responseType: 'blob', timeout: 30_000, signal }),
  results:   (days = 7)         => api.get('/ai-team/results', { params: { days } }),
  callNext:  (id)               => api.post(`/ai-team/calls/${id}/next`, {}, { timeout: 90_000 }),
  callAdd:   (id, add)          => api.post(`/ai-team/calls/${id}/members`, { add }, { timeout: 90_000 }),
  transcribe: (blob)            => { const f = new FormData(); f.append('audio', blob, 'speech.wav'); return api.post('/ai-team/calls/transcribe', f, { timeout: 60_000 }); },
};

export const socialAPI = {
  options:   ()                => api.get('/social/options'),
  upcoming:  (days = 3)        => api.get('/social/upcoming', { params: { days } }),
  history:   (limit = 40)      => api.get('/social/history', { params: { limit } }),
  prepare:   (slotKey)         => api.post('/social/prepare', { slotKey }),
  create:    (data)            => api.post('/social/posts', data),
  upload:    (form, onUploadProgress) => api.post('/social/posts/upload', form, { onUploadProgress, timeout: 10 * 60_000 }),
  get:       (id)              => api.get(`/social/posts/${id}`),
  image:     (id)              => api.get(`/social/posts/${id}/image`, { responseType: 'blob' }),
  video:     (id)              => api.get(`/social/posts/${id}/video`, { responseType: 'blob' }),
  caption:   (id, caption)     => api.patch(`/social/posts/${id}`, { caption }),
  redraw:    (id, data)        => api.post(`/social/posts/${id}/redraw`, data),
  reject:    (id)              => api.post(`/social/posts/${id}/reject`),
  restore:   (id)              => api.post(`/social/posts/${id}/restore`),
  platforms: (id, platforms)   => api.post(`/social/posts/${id}/platforms`, { platforms }),
  publish:   (id)              => api.post(`/social/posts/${id}/publish`),
  send:      (id, platform)    => api.post(`/social/posts/${id}/send/${platform}`),
  ai:        (id, data)        => api.post(`/social/posts/${id}/ai`, data),
  refreshStats: ()             => api.post('/social/stats/refresh'),
  settings:  (data)            => api.patch('/social/settings', data),
  resume:    ()                => api.post('/social/resume'),
};
