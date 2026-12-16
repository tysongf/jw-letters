import { detectLanguage } from './lib/detect.js';
import { LANGS } from './lib/letter.js';
import en from './locales/en.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import es from './locales/es.json';

const LOCALES = { en, fr, de, es };
const LANG_FLAG = { en: 'GB', fr: 'FR', de: 'DE', es: 'ES' };
const PAGES = {
  privacy: () => import('./pages/privacy.js'),
  terms: () => import('./pages/terms.js'),
  support: () => import('./pages/support.js'),
  sources: () => import('./pages/sources.js'),
};
const LINK_PATHS = {
  home: './',
  privacy: 'privacy.html',
  terms: 'terms.html',
  support: 'support.html',
  sources: 'sources.html',
};
const LINK_KEYS = {
  home: 'navHome',
  privacy: 'privacyPolicy',
  terms: 'termsOfUse',
  support: 'supportFaq',
  sources: 'sourcesAttributions',
};

const page = document.body.dataset.page;
const select = document.getElementById('lang');
const flagImg = document.getElementById('lang-flag');
const titleEl = document.getElementById('page-title');
const taglineEl = document.getElementById('page-tagline');
const updatedEl = document.getElementById('page-updated');
const bodyEl = document.getElementById('page-body');
const backLink = document.querySelector('.backlink');
const langLabel = document.querySelector('label[for="lang"]');
const footNav = document.querySelector('.footnav');
const footerNote = document.getElementById('footer-note');

const enSnapshot = {
  docTitle: document.title,
  title: titleEl?.textContent ?? '',
  tagline: taglineEl?.textContent ?? '',
  updated: updatedEl?.textContent ?? '',
  body: bodyEl?.innerHTML ?? '',
};

let flagCountries = [];
let countryDates = null;

function updateFlag(lang) {
  if (!flagImg) return;
  const cc = LANG_FLAG[lang];
  if (cc && flagCountries.includes(cc)) {
    flagImg.src = `${import.meta.env.BASE_URL}flags/${cc}.svg`;
    flagImg.hidden = false;
  } else {
    flagImg.hidden = true;
    flagImg.removeAttribute('src');
  }
}

function updateLinks(lang) {
  const suffix = lang === 'en' ? '' : `?lang=${lang}`;
  for (const a of document.querySelectorAll('a[data-page-link]')) {
    const key = a.dataset.pageLink;
    if (LINK_PATHS[key]) a.setAttribute('href', `${LINK_PATHS[key]}${suffix}`);
    if (key !== 'home' && LINK_KEYS[key] && a.closest('.footnav')) {
      a.textContent = LOCALES[lang][LINK_KEYS[key]];
    } else if (key === 'home' && a.closest('.footnav')) {
      a.textContent = LOCALES[lang].navHome;
    }
  }
}

function annotateCountryDates(lang) {
  if (page !== 'sources' || !countryDates) return;
  const container = document.getElementById('country-sources');
  if (!container) return;
  const labels = {
    en: 'retrieved',
    fr: 'consulté le',
    de: 'abgerufen am',
    es: 'consultado el',
  };
  for (const h3 of container.querySelectorAll('h3')) {
    const base = h3.textContent.replace(/\s+-\s+.*$/, '');
    const match = base.match(/\(([A-Z]{2})\)\s*$/);
    if (!match) continue;
    const date = countryDates[match[1]];
    if (!date) continue;
    h3.textContent = `${base} - ${labels[lang] ?? labels.en} ${date}`;
  }
}

async function applyLanguage(lang, syncUrl = false) {
  const l = LANGS.includes(lang) ? lang : 'en';
  const loc = LOCALES[l] ?? en;

  document.documentElement.lang = l;
  if (select) select.value = l;
  updateFlag(l);

  if (backLink) backLink.textContent = `\u2190 ${loc.backToWriter}`;
  if (langLabel) langLabel.textContent = loc.language;
  if (footNav) footNav.setAttribute('aria-label', loc.sitePages);
  if (footerNote) footerNote.textContent = loc.aboutIndependent;

  if (l === 'en') {
    document.title = enSnapshot.docTitle;
    if (titleEl) titleEl.textContent = enSnapshot.title;
    if (taglineEl) taglineEl.textContent = enSnapshot.tagline;
    if (updatedEl) updatedEl.textContent = enSnapshot.updated;
    if (bodyEl) bodyEl.innerHTML = enSnapshot.body;
  } else if (PAGES[page]) {
    const mod = (await PAGES[page]()).default;
    const data = mod[l];
    if (data) {
      document.title = data.docTitle;
      if (titleEl) titleEl.textContent = data.title;
      if (taglineEl) taglineEl.textContent = data.tagline;
      if (updatedEl && data.updated) updatedEl.textContent = data.updated;
      if (bodyEl) bodyEl.innerHTML = data.body;
    }
  }

  updateLinks(l);
  annotateCountryDates(l);

  if (syncUrl) {
    const url = new URL(location.href);
    if (l === 'en') url.searchParams.delete('lang');
    else url.searchParams.set('lang', l);
    history.replaceState(null, '', url.pathname + url.search);
  }
}

const param = new URLSearchParams(location.search).get('lang');
const initialLang = LANGS.includes(param) ? param : detectLanguage(navigator.languages ?? [navigator.language]);

if (select) {
  select.addEventListener('change', (e) => {
    applyLanguage(e.target.value, true);
  });
}

fetch(`${import.meta.env.BASE_URL}flags/index.json`, { credentials: 'omit' })
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d?.countries) {
      flagCountries = d.countries;
      updateFlag(select?.value || initialLang);
    }
  })
  .catch(() => {});

if (page === 'sources') {
  fetch(`${import.meta.env.BASE_URL}data/v1/countries.json`, { credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : null))
    .then((cs) => {
      if (Array.isArray(cs)) {
        countryDates = Object.fromEntries(cs.map((c) => [c.code, c.generatedAt?.slice(0, 10)]).filter(([, d]) => d));
        annotateCountryDates(select?.value || initialLang);
      }
    })
    .catch(() => {});
}

applyLanguage(initialLang, false);
