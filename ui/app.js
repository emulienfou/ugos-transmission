// Transmission web UI for UGOS Pro. Plain ES module, no build step.
// Talks to Transmission's RPC on the same origin (legacy method names, which
// Transmission 4.x still accepts).

import { t, tn, lang, LANGS, savedLang, saveLang, translateDom } from './i18n.js';

const RPC_URL = '../ug-rpc'; // relative to /transmission/web/, so it also works behind the UGOS gateway
const BASE_DIR = '/downloads';
let titleSpeeds = (() => { try { return localStorage.getItem('ug-title-speeds') !== '0'; } catch { return true; } })();
let pollMs = (() => { try { const r = Number(localStorage.getItem('ug-refresh')); return r >= 1000 ? r : 2000; } catch { return 2000; } })();

/* ---------- icons (24px line icons) ---------- */
const ICONS = {
  all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  down: '<path d="M12 4v13M6 11l6 6 6-6M5 20.5h14"/>',
  up: '<path d="M12 20V7M6 13l6-6 6 6M5 3.5h14"/>',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
  play: '<path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7z"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.3v.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13h9l1-13M10 10.5v6M14 10.5v6"/>',
  edit: '<path d="M4.5 19.5l1-4.2L16 4.8a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.7 18.5z"/><path d="M14.2 6.6l3.2 3.2"/>',
  verify: '<path d="M12 3.5l7.5 3v5.5c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6.5z"/><path d="M8.7 12.2l2.3 2.3 4.4-4.6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  turtle: '<path d="M4 15.5c0-4 3.4-7.5 7.5-7.5S19 11.5 19 15.5z"/><path d="M19 13.5h1.6a1.6 1.6 0 0 0 0-3.2H19.2M7 15.5l-1 3M16 15.5l1 3M2.5 15.5h1.5M8.5 9l1.8 3.2h3.4L15.5 9M10.3 12.2l-1.4 3.3M13.7 12.2l1.4 3.3"/>',
  gauge: '<path d="M4.5 17a8 8 0 1 1 15 0"/><path d="M12 13l4-4.5"/><circle cx="12" cy="13.5" r="1.3"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4.5 14.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  inbox: '<path d="M3.5 13.5l2.6-7.3A1.5 1.5 0 0 1 7.5 5.2h9a1.5 1.5 0 0 1 1.4 1L20.5 13.5v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3.5 13.5h5l1 2h5l1-2h5"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.4 2.4 5-5"/>',
  gear: '<circle cx="12" cy="12" r="2.8"/><path d="M10.3 3.5h3.4l.5 2.4 1.7 1 2.3-.8 1.7 2.9-1.8 1.6v2l1.8 1.6-1.7 2.9-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-2.9 1.8-1.6v-2L3.9 9l1.7-2.9 2.3.8 1.7-1z"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 8l-4 4 4 4"/><path d="M5 12h10"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2"/>',
  folder: '<path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v8.3A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.firstChild) el.innerHTML = svg(el.dataset.icon);
  });
}

/* ---------- helpers ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
function fmtBytes(n) {
  if (!(n > 0)) return '0 B';
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), UNITS.length - 1);
  const v = n / 1024 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${UNITS[i]}`;
}
const fmtSpeed = (n) => `${fmtBytes(n)}/s`;
function fmtEta(s) {
  if (s == null || s < 0) return '∞';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
}
const fmtDate = (x) => (x > 0 ? new Date(x * 1000).toLocaleString(lang) : '—');
const fmtTime = (x) => new Date(x * 1000).toLocaleTimeString(lang);
const pct = (x) => `${(Math.floor(x * 1000) / 10).toFixed(x >= 1 ? 0 : 1)}%`;

function toast(msg, isErr = false) {
  const el = document.createElement('div');
  el.className = `toast${isErr ? ' err' : ''}`;
  el.innerHTML = `<span class="ic">${svg(isErr ? 'alert' : 'check')}</span><span>${esc(msg)}</span>`;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), isErr ? 6000 : 3000);
}

/* ---------- RPC ---------- */
let sessionId = null;
// Web UI login. Kept for the browser tab (sessionStorage) so a reload doesn't
// ask again, or on this device (localStorage) with "Keep me signed in".
const AUTH_KEY = 'ug-auth';
let authHeader = (() => { try { return sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY); } catch { return null; } })();
function saveAuth(remember) {
  try {
    sessionStorage.setItem(AUTH_KEY, authHeader);
    if (remember) localStorage.setItem(AUTH_KEY, authHeader); else localStorage.removeItem(AUTH_KEY);
  } catch {}
}
function clearAuth() {
  authHeader = null;
  try { sessionStorage.removeItem(AUTH_KEY); localStorage.removeItem(AUTH_KEY); } catch {}
}
const basicAuth = (u, p) => 'Basic ' + btoa(unescape(encodeURIComponent(`${u}:${p}`)));
function authUser() {
  try { const s = decodeURIComponent(escape(atob(authHeader.slice(6)))); return s.slice(0, s.indexOf(':')); } catch { return ''; }
}
const rememberedAuth = () => { try { return !!localStorage.getItem(AUTH_KEY); } catch { return false; } };

// Web UI login endpoints (served by the app, next to the RPC).
const LOGIN_URL = '../ug-login';
async function loginApi(path, body) {
  const res = await fetch(`${LOGIN_URL}/${path}`, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body),
  } : { credentials: 'same-origin' });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, ok: res.ok, data };
}
const lockedMinutes = (secs) => Math.max(1, Math.ceil((Number(secs) || 900) / 60));
const lockedMsg = (secs) => tn(lockedMinutes(secs), 'Too many failed sign-in attempts. Try again in {n} minutes.');
// Same rules as the server: username 1–64 characters without ":" or control
// characters, password 8–128 characters.
function loginProblem(u, p, p2) {
  if (!u || [...u].length > 64 || u.includes(':') || /[\x00-\x1f\x7f]/.test(u)) return t('Enter a username of up to 64 characters, without “:”.');
  if ([...p].length < 8 || [...p].length > 128) return t('Use a password of 8 to 128 characters.');
  if (p !== p2) return t('The passwords don’t match.');
  return null;
}
function loginErrorText(r) {
  const e = r.data && r.data.error;
  if (r.status === 429 || e === 'locked') return lockedMsg(r.data.retry_after);
  if (e === 'invalid_username') return t('Enter a username of up to 64 characters, without “:”.');
  if (e === 'weak_password') return t('Use a password of 8 to 128 characters.');
  if (e === 'wrong_credentials' || r.status === 401) return t('The current password is wrong.');
  return t('Couldn’t save the login: {error}', { error: e || `HTTP ${r.status}` });
}
// After the login is saved, Transmission restarts: wait until it answers again.
async function waitForTransmission(maxMs = 45000) {
  const end = Date.now() + maxMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(RPC_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: '{"method":"session-get"}' });
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

// First-launch consent to the Privacy Policy and License Agreement (UGREEN
// review rule). Nothing is sent to Transmission, including the login, until
// the user agrees. Bump CONSENT_VERSION when either document changes.
const CONSENT_VERSION = '2026-12-17';
let consentPromise = null;
function ensureConsent() {
  try { if (localStorage.getItem('ug-consent') === CONSENT_VERSION) return Promise.resolve(); } catch {}
  if (consentPromise) return consentPromise;
  const dlg = $('#consentDlg');
  consentPromise = new Promise((resolve) => {
    $('#consentErr').hidden = true;
    $('#consentNo').onclick = () => { $('#consentErr').hidden = false; };
    $('#consentForm').onsubmit = (e) => {
      e.preventDefault();
      try { localStorage.setItem('ug-consent', CONSENT_VERSION); } catch {}
      dlg.close();
      consentPromise = null;
      resolve();
    };
    dlg.addEventListener('cancel', (e) => e.preventDefault());
    dlg.showModal();
  });
  return consentPromise;
}

// Once per page load, after consent: if no web UI login exists yet (fresh
// install), ask the user to create one before anything else.
let setupChecked = null;
function ensureLoginExists() {
  if (!setupChecked) {
    setupChecked = (async () => {
      try {
        const r = await loginApi('status');
        if (r.ok && r.data.setup === false) await createLogin();
      } catch {}
    })();
  }
  return setupChecked;
}

async function rpc(method, args = {}) {
  await ensureConsent();
  await ensureLoginExists();
  for (let attempt = 0; attempt < 8; attempt++) {
    const headers = { 'Content-Type': 'application/json' };
    if (sessionId) headers['X-Transmission-Session-Id'] = sessionId;
    if (authHeader) headers.Authorization = authHeader;
    const res = await fetch(RPC_URL, {
      method: 'POST', headers, credentials: 'same-origin', body: JSON.stringify({ method, arguments: args }),
    });
    if (res.status === 409) { sessionId = res.headers.get('X-Transmission-Session-Id'); continue; }
    if (res.status === 401) { const failed = authHeader != null; clearAuth(); await login(failed ? t('Wrong username or password.') : null); continue; }
    if (res.status === 429) {
      let secs = Number(res.headers.get('Retry-After')) || 0;
      try { secs = (await res.json()).retry_after || secs; } catch {}
      await login(lockedMsg(secs));
      continue;
    }
    if (res.status === 503) {
      let err = '';
      try { err = (await res.json()).error; } catch {}
      if (err === 'setup_required') { await createLogin(); continue; }
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    if (body.result !== 'success') throw new Error(body.result);
    return body.arguments || {};
  }
  throw new Error(t('Could not reach Transmission'));
}

// Fresh install: the user chooses the web UI login here (it is no longer an
// App Center install field). The server keeps only a salted hash.
let setupPromise = null;
function createLogin() {
  if (setupPromise) return setupPromise;
  const dlg = $('#setupDlg');
  const err = (msg) => { $('#setupErr').textContent = msg || ''; $('#setupErr').hidden = !msg; };
  err(null);
  setupPromise = new Promise((resolve) => {
    $('#setupForm').onsubmit = async (e) => {
      e.preventDefault();
      const u = $('#sUser').value.trim(), p = $('#sPass').value, p2 = $('#sPass2').value;
      const problem = loginProblem(u, p, p2);
      if (problem) { err(problem); return; }
      const btn = $('#setupSave');
      btn.disabled = true;
      try {
        const r = await loginApi('setup', { username: u, password: p });
        if (r.status === 409) { // someone already created a login: sign in instead
          dlg.close(); setupPromise = null; toast(t('A login already exists. Sign in with it.'), true); resolve(); return;
        }
        if (!r.ok) { err(loginErrorText(r)); return; }
        authHeader = basicAuth(u, p);
        saveAuth($('#sRemember').checked);
        $('#sPass').value = ''; $('#sPass2').value = '';
        err(null);
        $('#setupWait').hidden = false;
        await waitForTransmission();
        $('#setupWait').hidden = true;
        dlg.close();
        setupPromise = null;
        toast(t('Login created'));
        resolve();
      } catch (ex) { err(t('Couldn’t save the login: {error}', { error: ex.message })); }
      finally { btn.disabled = false; }
    };
    dlg.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
    $('#setupWait').hidden = true;
    dlg.showModal();
  });
  return setupPromise;
}

let loginPromise = null;
function login(message) {
  if (loginPromise) return loginPromise;
  const dlg = $('#loginDlg');
  $('#loginErr').textContent = message || '';
  $('#loginErr').hidden = !message;
  loginPromise = new Promise((resolve) => {
    $('#loginForm').onsubmit = (e) => {
      e.preventDefault();
      const u = $('#lUser').value, p = $('#lPass').value;
      authHeader = basicAuth(u, p);
      saveAuth($('#lRemember').checked);
      $('#lPass').value = '';
      dlg.close();
      loginPromise = null;
      resolve();
    };
    dlg.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
    dlg.showModal();
  });
  return loginPromise;
}

/* ---------- state ---------- */
const S = {
  torrents: [],
  byId: new Map(),
  filter: 'all',
  query: '',
  sort: { key: 'added', desc: true },
  selected: new Set(),
  detailId: null,
  detailTab: 'general',
  detail: null,
  session: {},
  stats: {},
  connected: true,
};

const FILTERS = [
  { key: 'all', label: 'All', icon: 'all' },
  { key: 'downloading', label: 'Downloading', icon: 'down' },
  { key: 'seeding', label: 'Seeding', icon: 'up' },
  { key: 'paused', label: 'Paused', icon: 'pause' },
  { key: 'errors', label: 'Errors', icon: 'alert' },
];

const tr = t; // for functions whose torrent parameter is named t

// Transmission status codes
const ST = { STOPPED: 0, CHECK_WAIT: 1, CHECK: 2, DL_WAIT: 3, DL: 4, SEED_WAIT: 5, SEED: 6 };
const matches = {
  all: () => true,
  downloading: (t) => t.status === ST.DL || t.status === ST.DL_WAIT,
  seeding: (t) => t.status === ST.SEED || t.status === ST.SEED_WAIT,
  paused: (t) => t.status === ST.STOPPED,
  errors: (t) => t.error > 0,
};

function statusInfo(t) {
  if (t.error > 0) return { label: tr('Error'), cls: 'error' };
  switch (t.status) {
    case ST.STOPPED: return { label: t.percentDone >= 1 ? tr('Finished') : tr('Paused'), cls: 'paused' };
    case ST.CHECK_WAIT: return { label: tr('Queued check'), cls: 'queued' };
    case ST.CHECK: return { label: tr('Verifying {pct}', { pct: pct(t.recheckProgress) }), cls: 'check' };
    case ST.DL_WAIT: return { label: tr('Queued'), cls: 'queued' };
    case ST.DL: return { label: t.metadataPercentComplete < 1 ? tr('Getting info') : tr('Downloading'), cls: 'dl' };
    case ST.SEED_WAIT: return { label: tr('Queued seed'), cls: 'queued' };
    case ST.SEED: return { label: tr('Seeding'), cls: 'seed' };
    default: return { label: '—', cls: 'paused' };
  }
}

/* ---------- data loading ---------- */
const LIST_FIELDS = ['id', 'name', 'status', 'error', 'errorString', 'percentDone', 'rateDownload', 'rateUpload', 'eta',
  'totalSize', 'sizeWhenDone', 'leftUntilDone', 'uploadedEver', 'downloadedEver', 'uploadRatio', 'downloadDir', 'addedDate',
  'metadataPercentComplete', 'recheckProgress', 'peersConnected', 'peersSendingToUs', 'peersGettingFromUs', 'hashString', 'labels'];
const DETAIL_FIELDS = ['id', 'files', 'fileStats', 'peers', 'trackerStats', 'comment', 'creator', 'dateCreated', 'pieceCount',
  'pieceSize', 'magnetLink', 'doneDate', 'activityDate', 'corruptEver', 'haveValid', 'isPrivate', 'secondsDownloading', 'secondsSeeding'];

let pollTimer = null;
let sessionTick = 0;
async function refresh() {
  clearTimeout(pollTimer);
  try {
    const [list, stats, sess, det] = await Promise.all([
      rpc('torrent-get', { fields: LIST_FIELDS }),
      rpc('session-stats'),
      sessionTick++ % 5 === 0 ? rpc('session-get') : null,
      S.detailId != null ? rpc('torrent-get', { ids: [S.detailId], fields: DETAIL_FIELDS }) : null,
    ]);
    S.torrents = list.torrents;
    S.byId = new Map(S.torrents.map((t) => [t.id, t]));
    for (const id of S.selected) if (!S.byId.has(id)) S.selected.delete(id);
    S.stats = stats;
    if (sess) S.session = sess;
    if (S.detailId != null) {
      if (!S.byId.has(S.detailId)) closeDetail();
      else if (det && det.torrents[0]) S.detail = det.torrents[0];
    }
    S.connected = true;
    render();
  } catch (err) {
    if (S.connected) toast(t('Lost connection to Transmission: {error}', { error: err.message }), true);
    S.connected = false;
    updateTitle();
    renderStatusbar();
  }
  pollTimer = setTimeout(refresh, pollMs);
}

/* ---------- rendering ---------- */
function visibleTorrents() {
  const q = S.query.trim().toLowerCase();
  const list = S.torrents.filter((t) => matches[S.filter](t) && (!q || t.name.toLowerCase().includes(q) || (t.labels || []).some((l) => l.toLowerCase().includes(q))));
  const { key, desc } = S.sort;
  const val = {
    name: (t) => t.name.toLowerCase(), size: (t) => t.sizeWhenDone, progress: (t) => t.percentDone,
    status: (t) => (t.error > 0 ? -1 : t.status), down: (t) => t.rateDownload, up: (t) => t.rateUpload,
    eta: (t) => (t.eta < 0 ? Infinity : t.eta), added: (t) => t.addedDate,
  }[key];
  list.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : a.id - b.id) * (desc ? -1 : 1); });
  return list;
}

function renderNav() {
  const nav = $('#nav');
  nav.innerHTML = FILTERS.map((f) => {
    const n = S.torrents.filter(matches[f.key]).length;
    return `<button class="nav-item${S.filter === f.key ? ' active' : ''}" data-filter="${f.key}">
      <span class="ic">${svg(f.icon)}</span><span>${esc(t(f.label))}</span><span class="count">${n}</span></button>`;
  }).join('');
}

const labelsHtml = (t) => (t.labels || []).map((l) => `<span class="tag">${esc(l)}</span>`).join('');

function rowHtml(t) {
  const st = statusInfo(t);
  const barCls = st.cls === 'seed' ? 'seed' : st.cls === 'paused' ? (t.percentDone >= 1 ? 'seed' : 'paused') : st.cls === 'error' ? 'error' : st.cls === 'check' ? 'check' : '';
  const prog = t.status === ST.CHECK ? t.recheckProgress : t.metadataPercentComplete < 1 ? t.metadataPercentComplete : t.percentDone;
  const sub = t.error > 0
    ? `<span class="sub err" title="${esc(t.errorString)}">${esc(t.errorString)}</span>`
    : `<span class="sub">${labelsHtml(t)}${esc(t.downloadDir)}</span>`;
  const done = fmtBytes(t.sizeWhenDone - t.leftUntilDone);
  const active = t.status === ST.DL || t.status === ST.SEED;
  const mobileMeta = [
    t.percentDone < 1 ? tr('{done} of {total}', { done, total: fmtBytes(t.sizeWhenDone) }) : fmtBytes(t.sizeWhenDone),
    active ? `↓ ${fmtSpeed(t.rateDownload)}  ↑ ${fmtSpeed(t.rateUpload)}` : '',
    t.status === ST.DL && t.eta >= 0 ? tr('ETA {eta}', { eta: fmtEta(t.eta) }) : '',
  ].filter(Boolean).join(' · ');
  return `<tr data-id="${t.id}" class="${S.selected.has(t.id) ? 'sel' : ''}">
    <td class="c-check"><input type="checkbox" class="cb row-cb" ${S.selected.has(t.id) ? 'checked' : ''} aria-label="${esc(tr('Select'))}"></td>
    <td class="c-name"><div class="name-cell"><span class="t" title="${esc(t.name)}">${esc(t.name)}</span>${sub}</div></td>
    <td class="c-size dim">${fmtBytes(t.sizeWhenDone)}</td>
    <td class="c-prog"><div class="prog"><div class="bar ${barCls}"><i style="width:${(prog * 100).toFixed(1)}%"></i></div><span class="pct">${pct(prog)}</span></div></td>
    <td class="c-status"><span class="badge ${st.cls}">${esc(st.label)}</span></td>
    <td class="c-num num">${active && t.rateDownload > 0 ? fmtSpeed(t.rateDownload) : '—'}</td>
    <td class="c-num c-up num">${active && t.rateUpload > 0 ? fmtSpeed(t.rateUpload) : '—'}</td>
    <td class="c-num num">${t.status === ST.DL ? fmtEta(t.eta) : '—'}</td>
    <td class="m-only">${esc(mobileMeta)}</td>
  </tr>`;
}

function renderTable() {
  const list = visibleTorrents();
  $('#rows').innerHTML = list.map(rowHtml).join('');
  const empty = list.length === 0;
  $('#empty').hidden = !empty;
  if (empty) {
    $('#emptyText').textContent = S.torrents.length === 0 ? t('No torrents yet. Click Add to start a download.')
      : S.query ? t('No torrents match your search') : t('No torrents in this list');
  }
  const visIds = list.map((t) => t.id);
  const nSel = visIds.filter((id) => S.selected.has(id)).length;
  const all = $('#checkAll');
  all.checked = nSel > 0 && nSel === visIds.length;
  all.indeterminate = nSel > 0 && nSel < visIds.length;
  document.querySelectorAll('th.sortable').forEach((th) => {
    th.classList.toggle('sorted', th.dataset.sort === S.sort.key);
    th.classList.toggle('desc', th.dataset.sort === S.sort.key && S.sort.desc);
  });
  renderToolbar();
}

function renderToolbar() {
  const sel = [...S.selected].map((id) => S.byId.get(id)).filter(Boolean);
  $('#startBtn').disabled = !sel.some((t) => t.status === ST.STOPPED);
  $('#stopBtn').disabled = !sel.some((t) => t.status !== ST.STOPPED);
  $('#editBtn').disabled = sel.length === 0;
  $('#verifyBtn').disabled = sel.length === 0;
  $('#removeBtn').disabled = sel.length === 0;
}

function updateTitle() {
  document.title = titleSpeeds && S.connected
    ? `Transmission ↓ ${fmtSpeed(S.stats.downloadSpeed || 0)} ↑ ${fmtSpeed(S.stats.uploadSpeed || 0)}`
    : 'Transmission';
}

function renderSpeeds() {
  $('#totDown').textContent = fmtSpeed(S.stats.downloadSpeed || 0);
  $('#totUp').textContent = fmtSpeed(S.stats.uploadSpeed || 0);
  updateTitle();
  const alt = !!S.session['alt-speed-enabled'];
  $('#turtle').checked = alt;
  $('.turtle-row').classList.toggle('on', alt);
}

function renderStatusbar() {
  const bar = $('#statusbar');
  if (!S.connected) { bar.innerHTML = `<span class="hint warn">${esc(t('Not connected — retrying…'))}</span>`; return; }
  const n = S.torrents.length;
  const parts = [tn(n, '{n} torrents')];
  if (S.selected.size) parts.push(t('{n} selected', { n: S.selected.size }));
  const s = S.session;
  if (s['alt-speed-enabled']) parts.push(t('Turtle mode: ↓ {down} kB/s ↑ {up} kB/s', { down: s['alt-speed-down'], up: s['alt-speed-up'] }));
  else {
    if (s['speed-limit-down-enabled']) parts.push(t('Download limit {n} kB/s', { n: s['speed-limit-down'] }));
    if (s['speed-limit-up-enabled']) parts.push(t('Upload limit {n} kB/s', { n: s['speed-limit-up'] }));
  }
  if (s.version) parts.push(`Transmission ${String(s.version).split(' ')[0]}`);
  bar.innerHTML = parts.map((p) => `<span>${esc(p)}</span>`).join('');
}

function render() {
  renderNav();
  renderTable();
  renderSpeeds();
  renderStatusbar();
  renderDetail();
}

/* ---------- detail panel ---------- */
function openDetail(id) {
  if (S.detailId !== id) { S.detail = null; }
  S.detailId = id;
  $('#detail').hidden = false;
  renderDetail();
  refresh();
}
function closeDetail() {
  S.detailId = null; S.detail = null;
  $('#detail').hidden = true;
}

function renderDetail() {
  if (S.detailId == null) return;
  const t = S.byId.get(S.detailId);
  if (!t) return;
  $('#detailTitle').textContent = t.name;
  document.querySelectorAll('#detailTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === S.detailTab));
  const d = S.detail;
  const body = $('#detailBody');
  if (body.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; // don't close an open menu
  // Don't clobber a scrolled list or a checkbox mid-click more than needed.
  const html = !d ? `<p class="muted">${esc(t('Loading…'))}</p>` : ({ general: generalHtml, files: filesHtml, peers: peersHtml, trackers: trackersHtml })[S.detailTab](t, d);
  if (body.dataset.html !== html) { body.innerHTML = html; body.dataset.html = html; }
}

function generalHtml(t, d) {
  const st = statusInfo(t);
  const kv = (rows) => `<dl class="kv">${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(tr(k))}</dt><dd>${v}</dd>`).join('')}</dl>`;
  return `<div class="section-title">${esc(tr('Transfer'))}</div>${kv([
    ['Status', `<span class="badge ${st.cls}">${esc(st.label)}</span>`],
    t.error > 0 && ['Error', `<span class="hint warn" style="margin:0">${esc(t.errorString)}</span>`],
    ['Progress', esc(tr('{pct} ({done} of {total})', { pct: pct(t.percentDone), done: fmtBytes(t.sizeWhenDone - t.leftUntilDone), total: fmtBytes(t.sizeWhenDone) }))],
    ['Download speed', fmtSpeed(t.rateDownload)],
    ['Upload speed', fmtSpeed(t.rateUpload)],
    ['ETA', t.status === ST.DL ? fmtEta(t.eta) : '—'],
    ['Downloaded', fmtBytes(t.downloadedEver)],
    ['Uploaded', esc(tr('{size} (ratio {ratio})', { size: fmtBytes(t.uploadedEver), ratio: t.uploadRatio >= 0 ? t.uploadRatio.toFixed(2) : '—' }))],
    ['Peers', esc(tr('{connected} connected · {sending} sending · {receiving} receiving', { connected: t.peersConnected, sending: t.peersSendingToUs, receiving: t.peersGettingFromUs }))],
    d.corruptEver > 0 && ['Corrupt', fmtBytes(d.corruptEver)],
  ])}
  <div class="section-title">${esc(tr('Details'))}</div>${kv([
    ['Location', esc(t.downloadDir)],
    t.labels?.length > 0 && ['Labels', labelsHtml(t)],
    ['Size', esc(tr('{size} · {n} pieces of {piece}', { size: fmtBytes(t.totalSize), n: d.pieceCount, piece: fmtBytes(d.pieceSize) }))],
    ['Hash', `<code>${esc(t.hashString)}</code>`],
    ['Added', fmtDate(t.addedDate)],
    ['Completed', fmtDate(d.doneDate)],
    ['Last activity', fmtDate(d.activityDate)],
    ['Created', d.creator ? esc(tr('{date} by {creator}', { date: fmtDate(d.dateCreated), creator: d.creator })) : fmtDate(d.dateCreated)],
    ['Private', esc(d.isPrivate ? tr('Yes') : tr('No'))],
    d.comment && ['Comment', esc(d.comment)],
  ])}`;
}

const prioOptions = (v) => [[1, tr('High')], [0, tr('Normal')], [-1, tr('Low')]]
  .map(([o, l]) => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(l)}</option>`).join('');

function filesHtml(t, d) {
  if (!d.files || d.files.length === 0) return `<p class="muted">${esc(tr('The file list appears once the torrent’s info has been downloaded.'))}</p>`;
  const rows = d.files.map((f, i) => {
    const s = d.fileStats[i] || {};
    const p = f.length > 0 ? f.bytesCompleted / f.length : 1;
    const name = f.name.includes('/') && d.files.length > 1 ? f.name.slice(f.name.indexOf('/') + 1) : f.name;
    return `<tr><td><div class="file-name"><input type="checkbox" class="cb file-cb" data-idx="${i}" ${s.wanted ? 'checked' : ''} title="${esc(tr('Download this file'))}"><span title="${esc(f.name)}">${esc(name)}</span></div>
      <div class="file-prog ${p >= 1 ? 'done' : ''}"><i style="width:${(p * 100).toFixed(1)}%"></i></div></td>
      <td><select class="input file-prio" data-idx="${i}" aria-label="${esc(tr('Priority'))}">${prioOptions(s.priority)}</select></td>
      <td class="r">${fmtBytes(f.length)}</td><td class="r">${pct(p)}</td></tr>`;
  }).join('');
  return `<table class="mini-table"><colgroup><col><col style="width:98px"><col style="width:76px"><col style="width:58px"></colgroup>
    <thead><tr><th>${esc(tr('Name'))}</th><th>${esc(tr('Priority'))}</th><th class="r">${esc(tr('Size'))}</th><th class="r">${esc(tr('Done'))}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function peersHtml(t, d) {
  if (!d.peers || d.peers.length === 0) return `<p class="muted">${esc(tr('Not connected to any peers.'))}</p>`;
  const peers = [...d.peers].sort((a, b) => (b.rateToClient + b.rateToPeer) - (a.rateToClient + a.rateToPeer));
  const rows = peers.map((p) => `<tr><td title="${esc(p.address)}">${esc(p.address)}</td>
    <td title="${esc(p.clientName)}">${esc(p.clientName)}</td><td class="r">${pct(p.progress)}</td>
    <td class="r">${p.rateToClient ? fmtSpeed(p.rateToClient) : '—'}</td><td class="r">${p.rateToPeer ? fmtSpeed(p.rateToPeer) : '—'}</td></tr>`).join('');
  return `<table class="mini-table"><colgroup><col><col><col style="width:60px"><col style="width:76px"><col style="width:76px"></colgroup>
    <thead><tr><th>${esc(tr('Address'))}</th><th>${esc(tr('Client'))}</th><th class="r">${esc(tr('Progress'))}</th><th class="r">↓</th><th class="r">↑</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function trackersHtml(t, d) {
  if (!d.trackerStats || d.trackerStats.length === 0) return `<p class="muted">${esc(tr('No trackers (this torrent uses DHT and peer exchange only).'))}</p>`;
  const ann = (x) => {
    if (x.lastAnnounceSucceeded) return esc(x.lastAnnounceTime > 0 ? tr('Last announce OK at {time}', { time: fmtTime(x.lastAnnounceTime) }) : tr('Last announce OK'));
    if (x.hasAnnounced) return `<span class="err">${esc(x.lastAnnounceResult || tr('Announce failed'))}</span>`;
    return esc(tr('Not announced yet'));
  };
  return d.trackerStats.map((x) => `<div class="tracker">
    <div class="host"><span class="badge ${x.tier === 0 ? '' : 'paused'}">${esc(tr('Tier {n}', { n: x.tier + 1 }))}</span>${esc(x.host || x.announce)}</div>
    <div class="meta"><span>${ann(x)}</span>
      <span>${esc(tr('Seeders {n}', { n: x.seederCount >= 0 ? x.seederCount : '—' }))}</span><span>${esc(tr('Leechers {n}', { n: x.leecherCount >= 0 ? x.leecherCount : '—' }))}</span>
      ${x.nextAnnounceTime > 0 ? `<span>${esc(tr('Next {time}', { time: fmtTime(x.nextAnnounceTime) }))}</span>` : ''}</div></div>`).join('');
}

/* ---------- actions ---------- */
async function act(method, ids, extra = {}, okMsg) {
  try {
    await rpc(method, { ids, ...extra });
    if (okMsg) toast(okMsg);
  } catch (e) { toast(e.message, true); }
  refresh();
}
const selIds = () => [...S.selected];

/* add dialog */
let pendingFiles = [];
function cleanSubdir(v) {
  return v.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/^downloads(\/|$)/, '').replace(/\/+$/, '');
}
function fullDir(sub) { return sub ? `${BASE_DIR}/${sub}` : BASE_DIR; }
function validSubdir(sub) { return !sub.split('/').some((p) => p === '..' || p === '.'); }

let freeTimer = null;
function updateFreeSpace(input = $('#dir'), out = $('#freeSpace')) {
  clearTimeout(freeTimer);
  freeTimer = setTimeout(async () => {
    const sub = cleanSubdir(input.value);
    if (!validSubdir(sub)) { out.textContent = t('The folder must be inside /downloads.'); return; }
    const free = (r) => t('{size} free', { size: fmtBytes(r['size-bytes']) });
    let text;
    try {
      text = free(await rpc('free-space', { path: fullDir(sub) }));
    } catch {
      text = t('New folder: Transmission will create it');
      try { text += ` · ${free(await rpc('free-space', { path: BASE_DIR }))}`; } catch {}
    }
    if (cleanSubdir(input.value) === sub) out.textContent = text;
  }, 250);
}
const inBase = (d) => d === BASE_DIR || d.startsWith(BASE_DIR + '/');
function fillDirList() {
  const dirs = new Set([S.session['download-dir'] || `${BASE_DIR}/complete`, ...S.torrents.map((x) => x.downloadDir)]);
  $('#dirList').innerHTML = [...dirs].filter(inBase).map((d) => `<option value="${esc(d.slice(BASE_DIR.length + 1))}">`).join('');
}

function openAdd(files) {
  const def = (S.session['download-dir'] || `${BASE_DIR}/complete`);
  fillDirList();
  if (!$('#dir').value) $('#dir').value = def.startsWith(BASE_DIR + '/') ? def.slice(BASE_DIR.length + 1) : '';
  pendingFiles = files || [];
  setAddTab(files && files.length ? 'file' : 'magnet');
  updateDropText();
  updateFreeSpace();
  $('#addDlg').showModal();
  if (!files) $('#magnet').focus();
}
function setAddTab(tab) {
  document.querySelectorAll('#addTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.add-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
  $('#addDlg').dataset.tab = tab;
}
function updateDropText() {
  $('#dropText').innerHTML = pendingFiles.length
    ? pendingFiles.map((f) => esc(f.name)).join('<br>') + `<br><u>${esc(t('Choose other files'))}</u>`
    : t('Drop .torrent files here, or <u>browse</u>');
}
const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(file);
});

async function submitAdd(e) {
  e.preventDefault();
  const sub = cleanSubdir($('#dir').value);
  if (!validSubdir(sub)) { toast(t('The download folder must be inside /downloads.'), true); return; }
  const base = { 'download-dir': fullDir(sub), paused: !$('#startNow').checked };
  const items = [];
  if ($('#addDlg').dataset.tab === 'file') {
    if (!pendingFiles.length) { toast(t('Choose a .torrent file first.'), true); return; }
    for (const f of pendingFiles) items.push({ label: f.name, args: { ...base, metainfo: await fileToBase64(f) } });
  } else {
    const links = $('#magnet').value.split(/\s+/).map((s) => s.trim()).filter(Boolean);
    if (!links.length) { toast(t('Paste a magnet link first.'), true); return; }
    for (const l of links) items.push({ label: l, args: { ...base, filename: l } });
  }
  $('#addSubmit').disabled = true;
  let ok = 0;
  for (const it of items) {
    try {
      const r = await rpc('torrent-add', it.args);
      if (r['torrent-duplicate']) toast(t('Already added: {name}', { name: r['torrent-duplicate'].name }), true);
      else ok++;
    } catch (err) { toast(t('Couldn’t add {item}: {error}', { item: it.label.slice(0, 60), error: err.message }), true); }
  }
  $('#addSubmit').disabled = false;
  if (ok) {
    toast(tn(ok, '{n} torrents added'));
    $('#magnet').value = ''; pendingFiles = [];
    $('#addDlg').close();
  }
  refresh();
}

/* ---------- edit dialog ----------
   Edits one torrent or the whole selection. The form is filled once when the
   dialog opens, and only what the user changed is sent. */
const EDIT_FIELDS = ['id', 'name', 'labels', 'downloadDir', 'bandwidthPriority', 'downloadLimit', 'downloadLimited', 'uploadLimit',
  'uploadLimited', 'honorsSessionLimits', 'peer-limit', 'seedRatioLimit', 'seedRatioMode', 'seedIdleLimit', 'seedIdleMode',
  'trackerList', 'sequential_download', 'metadataPercentComplete', 'percentDone', 'error'];
// [select, number field, mode key, value key, mode value that uses the number]
const EDIT_LIMITS = [
  ['#eDown', '#eDownN', 'downloadLimited', 'downloadLimit'],
  ['#eUp', '#eUpN', 'uploadLimited', 'uploadLimit'],
  ['#eRatio', '#eRatioN', 'seedRatioMode', 'seedRatioLimit'],
  ['#eIdle', '#eIdleN', 'seedIdleMode', 'seedIdleLimit'],
];
const E = { ts: [], start: {} };

const parseLabels = (v) => [...new Set(v.split(',').map((l) => l.trim()).filter(Boolean))];
// The value all edited torrents share, or undefined when they differ.
const common = (key) => (E.ts.every((x) => x[key] === E.ts[0][key]) ? E.ts[0][key] : undefined);
const editControls = () => [...document.querySelectorAll('#editForm input, #editForm select, #editForm textarea')];
const editValue = (el) => (el.type === 'checkbox' ? (el.indeterminate ? '' : String(el.checked)) : el.value);
const edited = (sel) => editValue($(sel)) !== E.start[$(sel).id];

function setEditTab(tab) {
  document.querySelectorAll('#editTabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.edit-pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
}

function syncEdit() {
  for (const [sel, num] of EDIT_LIMITS) $(num).closest('.unit-input').hidden = $(sel).value !== '1';
  $('#eMoveBox').hidden = !edited('#eDir');
}

async function openEdit(ids) {
  if (!ids.length) return;
  try { E.ts = (await rpc('torrent-get', { ids, fields: EDIT_FIELDS })).torrents; } catch (err) { toast(err.message, true); return; }
  if (!E.ts.length) return;
  const one = E.ts.length === 1 ? E.ts[0] : null;
  $('#editTitle').textContent = one ? t('Edit torrent') : tn(E.ts.length, 'Edit {n} torrents');
  document.querySelectorAll('#editForm [data-one]').forEach((el) => { el.hidden = !one; });
  document.querySelectorAll('#editForm [data-many]').forEach((el) => { el.hidden = !!one; });

  $('#eName').value = one ? one.name : '';
  $('#eName').disabled = !one || one.metadataPercentComplete < 1;
  $('#eLabels').value = one ? one.labels.join(', ') : '';
  $('#eLabelsAdd').value = ''; $('#eLabelsDel').value = '';
  $('#labelList').innerHTML = [...new Set(S.torrents.flatMap((x) => x.labels || []))].sort().map((l) => `<option value="${esc(l)}">`).join('');
  const dir = common('downloadDir');
  $('#eDir').value = dir && inBase(dir) ? dir.slice(BASE_DIR.length + 1) : '';
  $('#eDir').placeholder = dir === undefined ? t('(different values)') : inBase(dir) ? t('(top level)') : dir;
  fillDirList();
  $('#eMove').value = 'move';
  $('#eFree').innerHTML = '&nbsp;';
  $('#eTrackers').value = one ? one.trackerList.trim() : '';
  $('#eQueue').value = '';

  const setSelect = (sel, v) => {
    const el = $(sel);
    el.querySelector('option[data-mixed]')?.remove();
    if (v === undefined) el.insertAdjacentHTML('afterbegin', `<option value="" data-mixed>${esc(t('(different values)'))}</option>`);
    el.value = v === undefined ? '' : String(Number(v));
  };
  setSelect('#ePrio', common('bandwidthPriority'));
  for (const [sel, num, mode, val] of EDIT_LIMITS) { setSelect(sel, common(mode)); $(num).value = common(val) ?? ''; }
  $('#ePeers').value = common('peer-limit') ?? '';
  for (const [sel, key] of [['#eHonor', 'honorsSessionLimits'], ['#eSeq', 'sequential_download']]) {
    const v = common(key);
    $(sel).checked = !!v; $(sel).indeterminate = v === undefined;
  }

  E.start = Object.fromEntries(editControls().map((el) => [el.id, editValue(el)]));
  $('#editErr').hidden = true;
  setEditTab('general');
  syncEdit();
  $('#editDlg').showModal();
}

// Transmission reports success even when a move or rename lands on something
// that already exists: a move overwrites it, a rename loses track of the
// files. free-space tells whether a path exists.
async function pathIsFree(path) {
  try { await rpc('free-space', { path }); return false; } catch (err) { return err.message === 'No such file or directory'; }
}

// Reads the changed fields; throws a message for the user if one is invalid.
function editChanges() {
  const set = {};
  const number = (sel, label, min, whole = true) => {
    const v = Number($(sel).value);
    if ($(sel).value === '' || !Number.isFinite(v)) throw new Error(t('{label}: enter a number', { label }));
    if (whole && !Number.isInteger(v)) throw new Error(t('{label}: enter a whole number', { label }));
    if (v < min) throw new Error(t('{label}: enter a value of at least {min}', { label, min }));
    return v;
  };
  const names = { '#eDown': t('Download limit'), '#eUp': t('Upload limit'), '#eRatio': t('Stop seeding at ratio'), '#eIdle': t('Stop seeding if idle for') };
  if (edited('#ePrio')) set.bandwidthPriority = Number($('#ePrio').value);
  for (const [sel, num, mode, val] of EDIT_LIMITS) {
    const on = $(sel).value === '1';
    if (edited(sel)) set[mode] = mode.endsWith('Limited') ? on : Number($(sel).value);
    if (on && (edited(sel) || edited(num))) set[val] = number(num, names[sel], sel === '#eRatio' ? 0 : 1, sel !== '#eRatio');
  }
  if (edited('#ePeers')) set['peer-limit'] = number('#ePeers', t('Maximum peers'), 1);
  if (edited('#eHonor')) set.honorsSessionLimits = $('#eHonor').checked;
  if (edited('#eSeq')) set.sequential_download = $('#eSeq').checked; // 4.1 field: only the new spelling works
  if (edited('#eTrackers')) set.trackerList = $('#eTrackers').value.trim();

  let labels = null; // torrent → its new label list
  if (edited('#eLabels')) { const l = parseLabels($('#eLabels').value); labels = () => l; }
  const add = parseLabels($('#eLabelsAdd').value), del = parseLabels($('#eLabelsDel').value);
  if (add.length || del.length) labels = (x) => [...new Set([...x.labels, ...add])].filter((l) => !del.includes(l));

  let name = null;
  if (edited('#eName')) {
    name = $('#eName').value.trim();
    if (!name || name === '.' || name === '..' || name.includes('/')) throw new Error(t('Enter a name without “/”.'));
    if (name === E.ts[0].name) name = null;
  }
  let dir = null;
  if (edited('#eDir')) {
    const sub = cleanSubdir($('#eDir').value);
    if (!validSubdir(sub)) throw new Error(t('The folder must be inside /downloads.'));
    dir = fullDir(sub);
  }
  return { set, labels, name, dir, move: $('#eMove').value === 'move', queue: $('#eQueue').value };
}

async function submitEdit(e) {
  e.preventDefault();
  const ids = E.ts.map((x) => x.id);
  $('#editSave').disabled = true;
  $('#editErr').hidden = true;
  let started = false;
  try {
    const c = editChanges();
    if (editControls().every((el) => editValue(el) === E.start[el.id])) { $('#editDlg').close(); return; }
    const moving = c.dir ? E.ts.filter((x) => x.downloadDir !== c.dir) : [];
    // After a local error ("No data found"), Transmission skips the move but still
    // reports success. Pointing it at its current folder first clears that.
    const stale = c.move ? moving.filter((x) => x.error === 3) : [];
    const exists = (name, dir) => new Error(t('“{name}” already exists in {folder}. Nothing was moved or renamed.', { name, folder: dir }));

    // Check rename and move targets before changing anything.
    if (c.name) {
      const dirs = [E.ts[0].downloadDir];
      if (E.ts[0].percentDone < 1 && S.session['incomplete-dir-enabled']) dirs.push(S.session['incomplete-dir']);
      for (const d of dirs) if (!(await pathIsFree(`${d}/${c.name}`))) throw exists(c.name, d);
    }
    if (c.move) {
      const seen = new Set();
      for (const x of moving) {
        const name = c.name || x.name;
        if (seen.has(name) || !(await pathIsFree(`${c.dir}/${name}`))) throw exists(name, c.dir);
        seen.add(name);
      }
      for (const x of stale) {
        const dirs = [x.downloadDir, ...(S.session['incomplete-dir-enabled'] ? [S.session['incomplete-dir']] : [])];
        let found = false;
        for (const p of dirs.flatMap((d) => [`${d}/${x.name}`, `${d}/${x.name}.part`])) found ||= !(await pathIsFree(p));
        if (!found && x.percentDone > 0) throw new Error(t('The files of “{name}” aren’t in {folder}, so they can’t be moved.', { name: x.name, folder: x.downloadDir }));
      }
    }

    started = true;
    if (Object.keys(c.set).length) await rpc('torrent-set', { ids, ...c.set });
    if (c.labels) for (const x of E.ts) await rpc('torrent-set', { ids: [x.id], labels: c.labels(x) });
    if (c.queue) await rpc(`queue-move-${c.queue}`, { ids });
    if (c.name) await rpc('torrent-rename-path', { ids, path: E.ts[0].name, name: c.name });
    if (moving.length) {
      const mIds = moving.map((x) => x.id);
      for (const x of stale) await rpc('torrent-set-location', { ids: [x.id], location: x.downloadDir, move: false });
      await rpc('torrent-set-location', { ids: mIds, location: c.dir, move: c.move });
      // Without a check, Transmission keeps showing 100% even if nothing is there.
      if (!c.move) await rpc('torrent-verify', { ids: mIds });
    }
    $('#editDlg').close();
    if (moving.length) toast(c.move ? t('Moving files to {folder}', { folder: c.dir }) : t('Checking the files in {folder}', { folder: c.dir }));
    else toast(t('Changes saved'));
  } catch (err) {
    // An error halfway: reload the form so it shows what was really saved.
    if (started) { $('#editDlg').close(); await openEdit(ids); }
    // Shown in the dialog: toasts are behind it.
    const msg = started ? t('Couldn’t save the changes: {error}', { error: err.message }) : err.message;
    if ($('#editDlg').open) { $('#editErr').textContent = msg; $('#editErr').hidden = false; } else toast(msg, true);
  } finally { $('#editSave').disabled = false; }
  refresh();
}

/* remove dialog */
function openRemove() {
  const ts = selIds().map((id) => S.byId.get(id)).filter(Boolean);
  if (!ts.length) return;
  $('#removeText').innerHTML = ts.length === 1
    ? t('Remove <b>{name}</b> from the list?', { name: esc(ts[0].name) })
    : tn(ts.length, 'Remove <b>{n} torrents</b> from the list?');
  $('#removeData').checked = false;
  $('#removeWarn').hidden = true;
  $('#removeDlg').showModal();
}

/* ---------- settings dialog ----------
   Mirrors the Transmission desktop preferences (Speed, Downloading, Seeding,
   Privacy, Network) plus UI-only options, like flood-for-transmission.
   Edits are kept per field across pages; Save sends only changed keys. */
const KBS = 'kB/s';
const MIN = 'min';
const DAYS = [[127, 'Every day'], [62, 'Weekdays'], [65, 'Weekends'], [1, 'Sunday'], [2, 'Monday'],
  [4, 'Tuesday'], [8, 'Wednesday'], [16, 'Thursday'], [32, 'Friday'], [64, 'Saturday']]; // tr_sched_day bits
const UI_DEFAULTS = { theme: 'auto', refresh: 2000, titleSpeeds: true, lang: 'auto' };
const SETTINGS_PAGES = [
  { id: 'speed', title: 'Speed', icon: 'gauge', sections: [
    { title: 'Speed limits', fields: [
      { kind: 'num', on: 'speed-limit-down-enabled', key: 'speed-limit-down', label: 'Download', unit: KBS, min: 0 },
      { kind: 'num', on: 'speed-limit-up-enabled', key: 'speed-limit-up', label: 'Upload', unit: KBS, min: 0 },
    ] },
    { title: 'Turtle mode', icon: 'turtle', hint: 'Alternative limits you can turn on from the sidebar or on a schedule.', fields: [
      { kind: 'switch', key: 'alt-speed-enabled', label: 'Turtle mode is on' },
      { kind: 'num', key: 'alt-speed-down', label: 'Download', unit: KBS, min: 0 },
      { kind: 'num', key: 'alt-speed-up', label: 'Upload', unit: KBS, min: 0 },
      { kind: 'switch', key: 'alt-speed-time-enabled', label: 'Turn on at scheduled times' },
      { kind: 'time', key: 'alt-speed-time-begin', label: 'From', dep: 'alt-speed-time-enabled' },
      { kind: 'time', key: 'alt-speed-time-end', label: 'To', dep: 'alt-speed-time-enabled' },
      { kind: 'select', key: 'alt-speed-time-day', label: 'On days', options: DAYS, num: true, dep: 'alt-speed-time-enabled' },
    ] },
  ] },
  { id: 'downloading', title: 'Downloads', icon: 'down', sections: [
    { title: 'Adding', fields: [
      { kind: 'dir', key: 'download-dir', label: 'Save to', freeSpace: true },
      { kind: 'switch', key: 'start-added-torrents', label: 'Start added torrents' },
    ] },
    { title: 'Download queue', fields: [
      { kind: 'num', on: 'download-queue-enabled', key: 'download-queue-size', label: 'Maximum active downloads', min: 1 },
      { kind: 'num', on: 'queue-stalled-enabled', key: 'queue-stalled-minutes', label: 'Inactive if no data shared for', unit: MIN, min: 1 },
    ] },
    { title: 'Incomplete', fields: [
      { kind: 'switch', key: 'rename-partial-files', label: 'Append ".part" to incomplete files’ names' },
      { kind: 'dir', on: 'incomplete-dir-enabled', key: 'incomplete-dir', label: 'Keep incomplete files in' },
    ] },
  ] },
  { id: 'seeding', title: 'Seeding', icon: 'up', sections: [
    { title: 'Limits', fields: [
      { kind: 'num', on: 'seedRatioLimited', key: 'seedRatioLimit', label: 'Stop seeding at ratio', min: 0, step: 0.1, float: true },
      { kind: 'num', on: 'idle-seeding-limit-enabled', key: 'idle-seeding-limit', label: 'Stop seeding if idle for', unit: MIN, min: 1 },
    ] },
    { title: 'Seeding queue', fields: [
      { kind: 'num', on: 'seed-queue-enabled', key: 'seed-queue-size', label: 'Maximum active uploads', min: 1 },
    ] },
  ] },
  { id: 'privacy', title: 'Privacy', icon: 'verify', sections: [
    { title: 'Encryption', fields: [
      { kind: 'select', key: 'encryption', label: 'Encryption mode',
        options: [['tolerated', 'Allow encryption'], ['preferred', 'Prefer encryption'], ['required', 'Require encryption']] },
    ] },
    { title: 'Blocklist', fields: [
      { kind: 'switch', key: 'blocklist-enabled', label: 'Enable blocklist' },
      { kind: 'text', key: 'blocklist-url', label: 'Blocklist URL', type: 'url', placeholder: 'https://…', dep: 'blocklist-enabled' },
      { kind: 'custom', render: () => blocklistHtml() },
    ] },
  ] },
  { id: 'network', title: 'Network', icon: 'globe', sections: [
    { title: 'Incoming peers', fields: [
      { kind: 'custom', render: () => portHtml() },
      { kind: 'switch', key: 'port-forwarding-enabled', label: 'Use UPnP or NAT-PMP port forwarding from my router' },
    ] },
    { title: 'Peer limits', fields: [
      { kind: 'num', key: 'peer-limit-per-torrent', label: 'Maximum peers per torrent', min: 1, max: 1024 },
      { kind: 'num', key: 'peer-limit-global', label: 'Maximum peers overall', min: 1, max: 1024 },
    ] },
    { title: 'Options', fields: [
      { kind: 'switch', key: 'utp-enabled', label: 'Enable µTP for peer connections' },
      { kind: 'switch', key: 'pex-enabled', label: 'Use PEX to find more peers' },
      { kind: 'switch', key: 'dht-enabled', label: 'Use DHT to find more peers' },
      { kind: 'switch', key: 'lpd-enabled', label: 'Use Local Peer Discovery to find more peers' },
    ] },
    { title: 'Default public trackers', hint: 'Added to every public torrent. One per line, with a blank line between tiers.', fields: [
      { kind: 'textarea', key: 'default-trackers', placeholder: 'udp://tracker.example.org:1337/announce' },
    ] },
  ] },
  { id: 'interface', title: 'Interface', icon: 'theme', sections: [
    { title: 'Appearance', hint: 'Saved in this browser only.', fields: [
      { kind: 'select', ui: 'theme', label: 'Theme', options: [['auto', 'Match system'], ['light', 'Light'], ['dark', 'Dark']] },
      { kind: 'select', ui: 'refresh', label: 'Refresh every', num: true,
        options: [[1000, '1 second'], [2000, '2 seconds'], [5000, '5 seconds'], [10000, '10 seconds']] },
      { kind: 'switch', ui: 'titleSpeeds', label: 'Show speeds in the browser tab title' },
    ] },
    { title: 'Language', hint: 'Automatic uses the language UGOS opens the app with, or else your browser’s language.', fields: [
      { kind: 'select', ui: 'lang', label: 'Language', noTranslate: true, options: () => [['auto', `${t('Automatic')} (${LANGS.find(([c]) => c === lang)[1]})`], ...LANGS] },
    ] },
  ] },
  { id: 'login', title: 'Web UI login', icon: 'lock', sections: [
    { title: 'Change username and password', hint: 'Stored on your NAS only, as a salted hash. Transmission restarts for a few seconds after a change.',
      fields: [{ kind: 'custom', render: () => loginHtml() }] },
  ] },
  { id: 'about', title: 'About', icon: 'info', sections: [{ fields: [{ kind: 'custom', render: () => aboutHtml() }] }] },
];
const SET_FIELDS = SETTINGS_PAGES.flatMap((p) => p.sections.flatMap((s) => s.fields)).filter((f) => f.kind !== 'custom');
const fieldId = (f) => f.key || `ui:${f.ui}`;
const FIELD_BY_ID = new Map();
for (const f of SET_FIELDS) {
  FIELD_BY_ID.set(fieldId(f), f);
  if (f.on) FIELD_BY_ID.set(f.on, { kind: 'switch', key: f.on, label: f.label });
}
const SET = { page: 'speed', orig: {}, draft: {}, portResult: null, blocklistBusy: false };

const minToTime = (m) => `${String(Math.floor((m || 0) / 60)).padStart(2, '0')}:${String((m || 0) % 60).padStart(2, '0')}`;
const timeToMin = (t) => { const [h, m] = String(t).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
function toSubdir(path) {
  const p = String(path || '');
  if (p === BASE_DIR) return '';
  return p.startsWith(`${BASE_DIR}/`) ? p.slice(BASE_DIR.length + 1) : p;
}
function readUiPrefs() {
  const ui = { ...UI_DEFAULTS, theme: currentTheme(), titleSpeeds, lang: savedLang() };
  try { const r = Number(localStorage.getItem('ug-refresh')); if (r >= 1000) ui.refresh = r; } catch {}
  return ui;
}

async function openSettings(page) {
  try { S.session = await rpc('session-get'); } catch (err) { toast(err.message, true); return; }
  const s = S.session, ui = readUiPrefs();
  SET.orig = {};
  for (const [id, f] of FIELD_BY_ID) {
    if (f.ui) SET.orig[id] = ui[f.ui];
    else if (f.kind === 'dir') SET.orig[id] = toSubdir(s[f.key]);
    else SET.orig[id] = s[f.key];
  }
  SET.draft = { ...SET.orig };
  SET.portResult = null;
  SET.page = typeof page === 'string' ? page : SET.page;
  $('#setMenu').innerHTML = `<div class="set-menu-title">${esc(t('Settings'))}</div>` + SETTINGS_PAGES.map((p) =>
    `<button type="button" class="nav-item" data-page="${p.id}"><span class="ic">${svg(p.icon)}</span><span>${esc(t(p.title))}</span></button>`).join('');
  renderSettings();
  $('#settingsDlg').showModal();
}

function renderSettings() {
  const page = SETTINGS_PAGES.find((p) => p.id === SET.page) || SETTINGS_PAGES[0];
  $('#setMenu').querySelectorAll('[data-page]').forEach((b) => b.classList.toggle('active', b.dataset.page === page.id));
  $('#setTitle').textContent = t(page.title);
  $('#setBody').innerHTML = page.sections.map((sec) => `<section class="set-section">
      ${sec.title ? `<div class="section-title">${sec.icon ? `<span class="ic">${svg(sec.icon)}</span>` : ''}${esc(t(sec.title))}</div>` : ''}
      ${sec.hint ? `<p class="hint set-hint">${esc(t(sec.hint))}</p>` : ''}
      ${sec.fields.map(fieldHtml).join('')}
    </section>`).join('');
  $('#setBody').scrollTop = 0;
  if (page.sections.some((sec) => sec.fields.some((f) => f.freeSpace))) updateSetFree();
  renderDirty();
}

function fieldHtml(f) {
  if (f.kind === 'custom') return f.render();
  const id = fieldId(f), v = SET.draft[id];
  const lbl = f.label ? t(f.label) : '', aria = lbl || t('Default public trackers');
  const off = (f.dep && !SET.draft[f.dep]) || (f.on && !SET.draft[f.on]);
  const dis = off ? ' disabled' : '';
  const label = f.on
    ? `<label class="set-label check-row"><input type="checkbox" class="switch" data-k="${f.on}" aria-label="${esc(lbl)}"${SET.draft[f.on] ? ' checked' : ''}><span>${esc(lbl)}</span></label>`
    : `<span class="set-label">${esc(lbl)}</span>`;
  let ctl = '';
  switch (f.kind) {
    case 'switch':
      return `<label class="set-row set-click"><span class="set-label">${esc(lbl)}</span><input type="checkbox" class="switch" data-k="${id}" aria-label="${esc(aria)}"${v ? ' checked' : ''}${dis}></label>`;
    case 'num':
      ctl = `<div class="unit-input"><input type="number" class="input" data-k="${id}" aria-label="${esc(aria)}" value="${esc(v ?? '')}" min="${f.min ?? 0}"${f.max ? ` max="${f.max}"` : ''} step="${f.step ?? 1}" inputmode="${f.float ? 'decimal' : 'numeric'}"${dis}>${f.unit ? `<span>${esc(t(f.unit))}</span>` : '<span></span>'}</div>`;
      break;
    case 'select': {
      let opts = typeof f.options === 'function' ? f.options() : f.options.map(([o, l]) => [o, t(l)]);
      if (v != null && !opts.some(([o]) => String(o) === String(v))) opts = [...opts, [v, t('Custom ({value})', { value: v })]];
      ctl = `<select class="input set-select" data-k="${id}" aria-label="${esc(aria)}"${dis}>${opts.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
      break;
    }
    case 'time':
      ctl = `<input type="time" class="input set-time" data-k="${id}" aria-label="${esc(aria)}" value="${minToTime(v)}"${dis}>`;
      break;
    case 'text':
      ctl = `<input type="${f.type || 'text'}" class="input set-text" data-k="${id}" aria-label="${esc(aria)}" value="${esc(v ?? '')}" placeholder="${esc(f.placeholder || '')}" spellcheck="false" autocomplete="off"${dis}>`;
      break;
    case 'textarea':
      return `<textarea class="input set-area" data-k="${id}" aria-label="${esc(aria)}" rows="4" placeholder="${esc(f.placeholder || '')}" spellcheck="false"${dis}>${esc(v ?? '')}</textarea>`;
    case 'dir':
      ctl = `<div class="dir-field set-dir${off ? ' is-off' : ''}"><span class="dir-prefix">${BASE_DIR}/</span><input class="input" data-k="${id}" aria-label="${esc(aria)}" value="${esc(v ?? '')}" placeholder="${esc(t('(top level)'))}" spellcheck="false" autocomplete="off"${dis}></div>`;
      if (f.freeSpace) return `<div class="set-row">${label}${ctl}</div><p class="hint set-sub" id="setFree">&nbsp;</p>`;
      break;
  }
  return `<div class="set-row">${label}${ctl}</div>`;
}

function portHtml() {
  const port = S.session['peer-port'] ?? '';
  const r = SET.portResult;
  const res = r == null ? '' : r === 'busy' ? esc(t('Testing…'))
    : r.error ? `<span class="bad-text">${esc(t('Couldn’t test the port: {error}', { error: r.error }))}</span>`
    : r.open ? `<span class="ok-text">${esc(t('Port is open: other peers can connect to you.'))}</span>`
    : `<span class="bad-text">${esc(t('Port is closed. Forward TCP and UDP {port} on your router to the NAS for faster downloads.', { port }))}</span>`;
  return `<div class="set-row"><span class="set-label">${esc(t('Port for incoming connections'))}</span>
      <div class="set-inline"><b class="set-mono">${esc(port)}</b><button type="button" class="btn sm" id="portTest"${r === 'busy' ? ' disabled' : ''}>${esc(t('Test port'))}</button></div></div>
    <p class="hint set-sub">${esc(t('Fixed by the app so it always matches the port UGOS opens for the container.'))}${res ? `<br>${res}` : ''}</p>`;
}

function blocklistHtml() {
  const n = S.session['blocklist-size'] ?? 0;
  return `<div class="set-row"><span class="set-label set-muted">${esc(tn(n, 'Blocklist contains {n} rules'))}</span>
    <button type="button" class="btn sm" id="blUpdate"${SET.blocklistBusy || !SET.draft['blocklist-url'] ? ' disabled' : ''}>${esc(SET.blocklistBusy ? t('Updating…') : t('Update'))}</button></div>`;
}

function aboutHtml() {
  const s = S.session;
  const L = (k) => esc(t(k));
  const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const docs = 'https://emulienfou.github.io/ugos-transmission';
  return `<dl class="kv set-kv">
      <dt>Transmission</dt><dd>${esc(s.version || '—')}</dd>
      <dt>${L('RPC version')}</dt><dd>${esc(s['rpc-version-semver'] || s['rpc-version'] || '—')}</dd>
      <dt>${L('Settings folder')}</dt><dd class="set-mono">${esc(s['config-dir'] || '—')}</dd>
      <dt>${L('Download folder')}</dt><dd class="set-mono">${BASE_DIR}</dd>
      <dt>${L('Peer port')}</dt><dd>${esc(s['peer-port'] ?? '—')}</dd>
    </dl>
    <div class="section-title">${L('This app')}</div>
    <dl class="kv set-kv">
      <dt>${L('Developer')}</dt><dd>${a('https://davidsanchez.me', 'David Sanchez')}</dd>
      <dt>${L('Help')}</dt><dd>${a(`${docs}/help.html`, t('Getting started'))}</dd>
      <dt>${L('Support')}</dt><dd>${a(`${docs}/support.html`, t('Technical support'))}</dd>
      <dt>${L('Privacy')}</dt><dd>${a(`${docs}/privacy.html`, t('Privacy Policy'))}</dd>
      <dt>${L('License')}</dt><dd>${a(`${docs}/license.html`, t('License Agreement'))} (GPL-3.0)</dd>
      <dt>${L('Source code')}</dt><dd>${a('https://github.com/emulienfou/ugos-transmission', 'github.com/emulienfou/ugos-transmission')}</dd>
    </dl>
    <div class="section-title">${L('Your consent')}</div>
    <p class="set-p">${L('You accepted the Privacy Policy and License Agreement in this browser. You can withdraw your consent at any time: the app then signs you out and stops working in this browser until you accept again.')}</p>
    <p class="set-p"><button type="button" class="btn sm danger-text" id="withdrawBtn">${L('Withdraw consent')}</button></p>
    <div class="section-title">${L('Not available on the NAS')}</div>
    <p class="set-p">${L('Desktop-only options (tray icon, notifications, sounds, watch folder, clipboard detection) don’t apply to a NAS service. Scripts that run when a download finishes aren’t offered either, because they would run inside the container.')}</p>
    <p class="set-p">${a('https://transmissionbt.com/', 'transmissionbt.com')}</p>`;
}

function loginHtml() {
  const L = (k) => esc(t(k));
  const row = (id, label, type, auto, value = '') => `<div class="set-row"><span class="set-label">${esc(label)}</span>
    <input id="${id}" class="input set-text" type="${type}" autocomplete="${auto}" value="${esc(value)}" spellcheck="false" aria-label="${esc(label)}"></div>`;
  return row('cpCur', t('Current password'), 'password', 'current-password')
    + row('cpUser', t('New username'), 'text', 'username', authUser())
    + row('cpPass', t('New password'), 'password', 'new-password')
    + row('cpPass2', t('Confirm new password'), 'password', 'new-password')
    + `<p class="hint warn set-sub" id="cpErr" hidden></p>
    <div class="set-row"><span class="set-label"></span><button type="button" class="btn sm primary" id="cpSave">${L('Change login')}</button></div>
    <p class="hint set-sub">${L('Forgot your password?')} ${L('Create a file or folder named transmission-reset-login in the download folder, then restart the app in App Center. You will then choose a new login.')}</p>`;
}

async function changeLogin() {
  const err = (msg) => { const el = $('#cpErr'); if (el) { el.textContent = msg || ''; el.hidden = !msg; } };
  const cur = $('#cpCur').value, u = $('#cpUser').value.trim(), p = $('#cpPass').value, p2 = $('#cpPass2').value;
  if (!cur) { err(t('Enter your current password.')); return; }
  const problem = loginProblem(u, p, p2);
  if (problem) { err(problem); return; }
  err(null);
  const btn = $('#cpSave');
  btn.disabled = true;
  try {
    const r = await loginApi('change', { username: authUser(), password: cur, new_username: u, new_password: p });
    if (!r.ok) { err(loginErrorText(r)); return; }
    authHeader = basicAuth(u, p);
    saveAuth(rememberedAuth());
    ['#cpCur', '#cpPass', '#cpPass2'].forEach((s) => { $(s).value = ''; });
    btn.textContent = t('Transmission is restarting…');
    await waitForTransmission();
    sessionId = null;
    toast(t('Login changed'));
  } catch (ex) { err(t('Couldn’t save the login: {error}', { error: ex.message })); }
  finally { const b = $('#cpSave'); if (b) { b.disabled = false; b.textContent = t('Change login'); } }
}

function changedIds() {
  return [...FIELD_BY_ID.keys()].filter((id) => String(SET.draft[id] ?? '') !== String(SET.orig[id] ?? ''));
}
function renderDirty() {
  const n = changedIds().length;
  $('#setDirty').textContent = n ? tn(n, '{n} unsaved changes') : '';
  SETTINGS_PAGES.forEach((p) => {
    const ids = p.sections.flatMap((s) => s.fields).filter((f) => f.kind !== 'custom').flatMap((f) => [fieldId(f), f.on].filter(Boolean));
    const dirty = ids.some((id) => String(SET.draft[id] ?? '') !== String(SET.orig[id] ?? ''));
    $(`#setMenu [data-page="${p.id}"]`)?.classList.toggle('dirty', dirty);
  });
}

let setFreeTimer = null;
function updateSetFree() {
  clearTimeout(setFreeTimer);
  setFreeTimer = setTimeout(async () => {
    const el = $('#setFree');
    if (!el) return;
    const sub = cleanSubdir(SET.draft['download-dir'] || '');
    if (!validSubdir(sub)) { el.textContent = t('The folder must be inside /downloads.'); return; }
    try { el.textContent = t('{size} free', { size: fmtBytes((await rpc('free-space', { path: fullDir(sub) }))['size-bytes']) }); }
    catch {
      let text = t('New folder: Transmission will create it');
      try { text += ` · ${t('{size} free', { size: fmtBytes((await rpc('free-space', { path: BASE_DIR }))['size-bytes']) })}`; } catch {}
      el.textContent = text;
    }
  }, 250);
}

function onSettingInput(e) {
  const el = e.target.closest('[data-k]');
  if (!el) return;
  const id = el.dataset.k, f = FIELD_BY_ID.get(id);
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (f?.kind === 'time') v = timeToMin(el.value);
  else if (f?.kind === 'select' && f.num) v = Number(el.value);
  else v = el.value;
  SET.draft[id] = v;
  // A switch can enable other fields on the page: re-render, keeping focus simple.
  if (el.type === 'checkbox' && e.type === 'change') renderSettings();
  else {
    if (id === 'download-dir') updateSetFree();
    if (id === 'blocklist-url') { const b = $('#blUpdate'); if (b) b.disabled = SET.blocklistBusy || !v; }
    renderDirty();
  }
}

function settingValue(id) {
  const f = FIELD_BY_ID.get(id), v = SET.draft[id], label = t(f.label);
  if (f.kind === 'num') {
    const n = f.float ? parseFloat(v) : Number(v);
    if (String(v).trim() === '' || !Number.isFinite(n) || (!f.float && !Number.isInteger(n))) throw new Error(f.float ? t('{label}: enter a number', { label }) : t('{label}: enter a whole number', { label }));
    if (n < (f.min ?? 0) || (f.max && n > f.max)) throw new Error(f.max ? t('{label}: enter a value from {min} to {max}', { label, min: f.min ?? 0, max: f.max }) : t('{label}: enter a value of at least {min}', { label, min: f.min ?? 0 }));
    return n;
  }
  if (f.kind === 'dir') {
    const sub = cleanSubdir(String(v || ''));
    if (!validSubdir(sub)) throw new Error(t('{label}: the folder must be inside /downloads', { label }));
    return fullDir(sub);
  }
  if (f.kind === 'text' && f.type === 'url' && v && !/^https?:\/\//i.test(v)) throw new Error(t('{label}: enter an http:// or https:// address', { label }));
  return v;
}

async function saveSettings(e) {
  e.preventDefault();
  const ids = changedIds();
  if (!ids.length) { $('#settingsDlg').close(); return; }
  const args = {}, ui = {};
  try {
    for (const id of ids) {
      const f = FIELD_BY_ID.get(id);
      if (f.ui) ui[f.ui] = SET.draft[id];
      else args[f.key] = settingValue(id);
    }
  } catch (err) {
    const f = FIELD_BY_ID.get(ids.find((id) => { try { settingValue(id); return false; } catch { return !FIELD_BY_ID.get(id).ui; } }));
    const page = f && SETTINGS_PAGES.find((p) => p.sections.some((s) => s.fields.some((x) => fieldId(x) === fieldId(f) || x.on === f.key)));
    if (page && page.id !== SET.page) { SET.page = page.id; renderSettings(); }
    toast(err.message, true);
    return;
  }
  $('#setSave').disabled = true;
  try {
    if (Object.keys(args).length) await rpc('session-set', args);
    if (ui.theme) setTheme(ui.theme);
    if ('titleSpeeds' in ui) {
      titleSpeeds = !!ui.titleSpeeds;
      try { localStorage.setItem('ug-title-speeds', titleSpeeds ? '1' : '0'); } catch {}
      updateTitle();
    }
    if (ui.refresh) { pollMs = ui.refresh; try { localStorage.setItem('ug-refresh', String(ui.refresh)); } catch {} }
    if (ui.lang) { saveLang(ui.lang); location.reload(); return; }
    S.session = await rpc('session-get');
    $('#settingsDlg').close();
    toast(t('Settings saved'));
    refresh();
  } catch (err) { toast(t('Couldn’t save settings: {error}', { error: err.message }), true); }
  finally { $('#setSave').disabled = false; }
}

async function testPort() {
  SET.portResult = 'busy';
  renderSettings();
  try { SET.portResult = { open: !!(await rpc('port-test'))['port-is-open'] }; }
  catch (err) { SET.portResult = { error: err.message }; }
  if ($('#settingsDlg').open && SET.page === 'network') renderSettings();
}

async function updateBlocklist() {
  const url = SET.draft['blocklist-url'];
  if (url && !/^https?:\/\//i.test(url)) { toast(t('{label}: enter an http:// or https:// address', { label: t('Blocklist URL') }), true); return; }
  SET.blocklistBusy = true;
  renderSettings();
  try {
    if (url !== SET.orig['blocklist-url']) { await rpc('session-set', { 'blocklist-url': url }); SET.orig['blocklist-url'] = url; }
    const r = await rpc('blocklist-update');
    S.session = { ...S.session, 'blocklist-size': r['blocklist-size'] };
    toast(tn(r['blocklist-size'] ?? 0, 'Blocklist updated: {n} rules'));
  } catch (err) { toast(t('Couldn’t update the blocklist: {error}', { error: err.message }), true); }
  SET.blocklistBusy = false;
  if ($('#settingsDlg').open && SET.page === 'privacy') renderSettings();
}

/* theme */
const THEMES = ['auto', 'light', 'dark'];
function currentTheme() { return document.documentElement.dataset.theme || 'auto'; }
function setTheme(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { localStorage.setItem('ug-theme', t); } catch {}
  $('#themeLabel').textContent = tr({ auto: 'Theme: Auto', light: 'Theme: Light', dark: 'Theme: Dark' }[t]);
}

/* ---------- events ---------- */
function bind() {
  $('#nav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    S.filter = b.dataset.filter;
    render();
  });
  $('#search').addEventListener('input', (e) => { S.query = e.target.value; renderTable(); });

  document.querySelectorAll('th.sortable').forEach((th) => th.addEventListener('click', () => {
    const k = th.dataset.sort;
    S.sort = S.sort.key === k ? { key: k, desc: !S.sort.desc } : { key: k, desc: k !== 'name' };
    renderTable();
  }));

  $('#rows').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const id = Number(tr.dataset.id);
    if (e.target.classList.contains('row-cb')) {
      e.target.checked ? S.selected.add(id) : S.selected.delete(id);
    } else if (e.metaKey || e.ctrlKey) {
      S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id);
    } else {
      S.selected = new Set([id]);
      openDetail(id);
    }
    renderTable(); renderStatusbar();
  });
  $('#checkAll').addEventListener('change', (e) => {
    const ids = visibleTorrents().map((t) => t.id);
    ids.forEach((id) => (e.target.checked ? S.selected.add(id) : S.selected.delete(id)));
    renderTable(); renderStatusbar();
  });

  $('#addBtn').onclick = () => openAdd();
  $('#startBtn').onclick = () => act('torrent-start', selIds());
  $('#stopBtn').onclick = () => act('torrent-stop', selIds());
  $('#verifyBtn').onclick = () => act('torrent-verify', selIds(), {}, t('Verifying local data'));
  $('#removeBtn').onclick = openRemove;
  $('#editBtn').onclick = () => openEdit(selIds());
  $('#detailEdit').onclick = () => { if (S.detailId != null) openEdit([S.detailId]); };
  $('#editTabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) setEditTab(b.dataset.tab); });
  $('#editForm').addEventListener('input', syncEdit);
  $('#eDir').addEventListener('input', () => updateFreeSpace($('#eDir'), $('#eFree')));
  $('#editForm').addEventListener('submit', submitEdit);

  $('#detailClose').onclick = closeDetail;
  $('#detailTabs').addEventListener('click', (e) => {
    const b = e.target.closest('.tab');
    if (!b) return;
    S.detailTab = b.dataset.tab;
    renderDetail();
  });
  $('#detailBody').addEventListener('change', async (e) => {
    const isPrio = e.target.classList.contains('file-prio');
    if (!(isPrio || e.target.classList.contains('file-cb')) || S.detailId == null) return;
    const idx = Number(e.target.dataset.idx);
    const key = isPrio ? { 1: 'priority-high', 0: 'priority-normal', '-1': 'priority-low' }[e.target.value]
      : e.target.checked ? 'files-wanted' : 'files-unwanted';
    if (isPrio) e.target.blur();
    try { await rpc('torrent-set', { ids: [S.detailId], [key]: [idx] }); }
    catch (err) { toast(err.message, true); }
    refresh();
  });

  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $('#addTabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) setAddTab(b.dataset.tab); });
  $('#addForm').addEventListener('submit', submitAdd);
  $('#dir').addEventListener('input', () => updateFreeSpace());
  $('#fileInput').addEventListener('change', (e) => { pendingFiles = [...e.target.files]; updateDropText(); });
  const drop = $('#drop');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault(); e.stopPropagation(); drop.classList.remove('over');
    pendingFiles = [...e.dataTransfer.files].filter((f) => f.name.endsWith('.torrent'));
    updateDropText();
  });

  $('#removeData').addEventListener('change', (e) => { $('#removeWarn').hidden = !e.target.checked; });
  $('#removeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const ids = selIds();
    const withData = $('#removeData').checked;
    $('#removeDlg').close();
    if (ids.includes(S.detailId)) closeDetail();
    ids.forEach((id) => S.selected.delete(id));
    act('torrent-remove', ids, { 'delete-local-data': withData }, withData ? t('Removed torrents and their files') : t('Removed torrents'));
  });

  $('#openSettings').onclick = () => openSettings();
  $('#setMenu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (b) { SET.page = b.dataset.page; renderSettings(); }
  });
  $('#setBody').addEventListener('input', onSettingInput);
  $('#setBody').addEventListener('change', onSettingInput);
  $('#setBody').addEventListener('click', (e) => {
    if (e.target.closest('#portTest')) testPort();
    if (e.target.closest('#blUpdate')) updateBlocklist();
    if (e.target.closest('#cpSave')) changeLogin();
    if (e.target.closest('#withdrawBtn')) $('#withdrawDlg').showModal();
  });
  // Enter in the login fields changes the login instead of saving settings.
  $('#setBody').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('#cpCur, #cpUser, #cpPass, #cpPass2')) { e.preventDefault(); changeLogin(); }
  });
  $('#withdrawForm').addEventListener('submit', (e) => {
    e.preventDefault();
    try { localStorage.removeItem('ug-consent'); } catch {}
    clearAuth();
    location.reload();
  });
  $('#withdrawNo').onclick = () => $('#withdrawDlg').close();
  $('#settingsForm').addEventListener('submit', saveSettings);
  $('#turtle').addEventListener('change', async (e) => {
    const on = e.target.checked;
    try {
      await rpc('session-set', { 'alt-speed-enabled': on });
      S.session = { ...S.session, 'alt-speed-enabled': on };
      toast(on ? t('Turtle mode on') : t('Turtle mode off'));
    } catch (err) { toast(err.message, true); }
    render();
  });
  $('#signOutBtn').onclick = () => { clearAuth(); location.reload(); };
  $('#themeBtn').onclick = () => setTheme(THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length]);
  setTheme(currentTheme()); // sync the label with the theme index.html restored

  // Drag .torrent files anywhere on the page
  let dragDepth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e) && !$('#addDlg').open) { dragDepth++; $('#dropOverlay').hidden = false; } });
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#dropOverlay').hidden = true; } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; $('#dropOverlay').hidden = true;
    const files = [...e.dataTransfer.files].filter((f) => f.name.endsWith('.torrent'));
    if (files.length) openAdd(files);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]') && S.detailId != null) closeDetail();
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.selected.size && !e.target.closest('input,textarea,select') && !document.querySelector('dialog[open]')) openRemove();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}

translateDom();
{
  const link = (href, text) => `<a href="https://emulienfou.github.io/ugos-transmission/${href}" target="_blank" rel="noopener">${esc(text)}</a>`;
  $('#consentIntro').innerHTML = t('Before you start, please read and accept the {privacy} and the {license}.', {
    privacy: link('privacy.html', t('Privacy Policy')), license: link('license.html', t('License Agreement and Terms of Use')) });
}
paintIcons();
setTheme(currentTheme());
bind();
refresh();
