// UI translations. Keys are the English texts; locales/<code>.js map them to
// translations. A value can be a string or, for counts, an object of
// Intl.PluralRules forms ({ one, other, few, many, ... }).
import zhCN from './locales/zh-CN.js';
import zhTW from './locales/zh-TW.js';
import deDE from './locales/de-DE.js';
import jaJP from './locales/ja-JP.js';
import frFR from './locales/fr-FR.js';
import nlNL from './locales/nl-NL.js';
import ptPT from './locales/pt-PT.js';
import esES from './locales/es-ES.js';
import itIT from './locales/it-IT.js';
import koKR from './locales/ko-KR.js';

// Same locales as App Center (project.yaml), each named in its own language.
export const LANGS = [
  ['en-US', 'English'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['de-DE', 'Deutsch'], ['ja-JP', '日本語'],
  ['fr-FR', 'Français'], ['nl-NL', 'Nederlands'], ['pt-PT', 'Português'], ['es-ES', 'Español'], ['it-IT', 'Italiano'],
  ['ko-KR', '한국어'],
];
const TABLES = {
  'en-US': {}, 'zh-CN': zhCN, 'zh-TW': zhTW, 'de-DE': deDE, 'ja-JP': jaJP, 'fr-FR': frFR, 'nl-NL': nlNL,
  'pt-PT': ptPT, 'es-ES': esES, 'it-IT': itIT, 'ko-KR': koKR,
};
// English plural forms (keys are the "other" form).
const EN_PLURALS = {
  '{n} torrents': { one: '{n} torrent' },
  '{n} torrents added': { one: '{n} torrent added' },
  '{n} unsaved changes': { one: '{n} unsaved change' },
  'Blocklist contains {n} rules': { one: 'Blocklist contains {n} rule' },
  'Blocklist updated: {n} rules': { one: 'Blocklist updated: {n} rule' },
  'Remove <b>{n} torrents</b> from the list?': { one: 'Remove <b>{n} torrent</b> from the list?' },
  'Too many failed sign-in attempts. Try again in {n} minutes.': { one: 'Too many failed sign-in attempts. Try again in {n} minute.' },
};

const LANG_KEY = 'ug-lang';

// Map any BCP 47 tag (fr, fr-CA, zh-Hant-HK, pt-BR…) to a supported locale.
export function matchLang(tag) {
  if (!tag) return null;
  const t = String(tag).replace('_', '-').toLowerCase();
  const exact = LANGS.find(([c]) => c.toLowerCase() === t);
  if (exact) return exact[0];
  if (t.startsWith('zh')) return /-(tw|hk|mo|hant)\b/.test(t) ? 'zh-TW' : 'zh-CN';
  const base = t.split('-')[0];
  const byBase = LANGS.find(([c]) => c.toLowerCase().startsWith(`${base}-`));
  return byBase ? byBase[0] : null;
}

// Language the UGOS desktop passed when it opened the app (URL ?lang=…),
// remembered for the tab so it survives reloads and in-app navigation.
function ugosLang() {
  try {
    const q = new URLSearchParams(location.search);
    const v = matchLang(q.get('lang') || q.get('language') || q.get('locale'));
    if (v) { sessionStorage.setItem('ug-ugos-lang', v); return v; }
    return matchLang(sessionStorage.getItem('ug-ugos-lang'));
  } catch { return null; }
}

export function savedLang() {
  try { return localStorage.getItem(LANG_KEY) || 'auto'; } catch { return 'auto'; }
}
export function saveLang(v) {
  try { if (v === 'auto') localStorage.removeItem(LANG_KEY); else localStorage.setItem(LANG_KEY, v); } catch {}
}

function resolveLang() {
  const saved = matchLang(savedLang());
  if (saved) return saved;
  const fromUgos = ugosLang();
  if (fromUgos) return fromUgos;
  for (const l of navigator.languages || [navigator.language]) { const m = matchLang(l); if (m) return m; }
  return 'en-US';
}

export const lang = resolveLang();
const table = TABLES[lang] || {};
const pluralRules = new Intl.PluralRules(lang);

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

export function t(key, vars) {
  const v = table[key];
  return fill(typeof v === 'string' && v ? v : key, vars);
}

// Count-dependent text; key is the English "other" form and uses {n}.
export function tn(n, key, vars) {
  const all = { n: n.toLocaleString(lang), ...vars };
  const form = pluralRules.select(n);
  const v = table[key];
  if (v && typeof v === 'object') return fill(v[form] || v.other || key, all);
  if (typeof v === 'string' && v) return fill(v, all);
  const en = EN_PLURALS[key];
  return fill(en && n === 1 ? en.one : key, all);
}

// Static text in index.html: data-i18n (text), data-i18n-html (trusted
// markup from our own tables), data-i18n-title, -placeholder, -aria.
export function translateDom(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}
