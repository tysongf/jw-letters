// Progressive enhancement script for static info pages (privacy, terms, support, sources).
// English content ships directly inside each HTML file so crawlers and no-JS browsers read it immediately.
// When the visitor selects another language (or arrives via `?lang=<code>`), this script swaps in the
// localized copy without using cookies or web storage.

import { LANGUAGE_FLAGS, PAGE_PATHS } from './config.js';
import { detectLanguage } from './lib/detect.js';
import { LANGS } from './lib/letter.js';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';

const LOCALE_MESSAGES = { en, fr, de, es };

const PAGE_TRANSLATION_LOADERS = {
  privacy: () => import('./pages/privacy.js'),
  terms: () => import('./pages/terms.js'),
  support: () => import('./pages/support.js'),
  sources: () => import('./pages/sources.js'),
};

const FOOTER_LINK_MESSAGE_KEYS = {
  home: 'navHome',
  privacy: 'privacyPolicy',
  terms: 'termsOfUse',
  support: 'supportFaq',
  sources: 'sourcesAttributions',
};

const RETRIEVED_DATE_LABELS = {
  en: 'retrieved',
  fr: 'consulté le',
  de: 'abgerufen am',
  es: 'consultado el',
};

const currentPageId = document.body.dataset.page;
const languageSelect = document.getElementById('lang');
const languageFlagImage = document.getElementById('lang-flag');
const pageTitleElement = document.getElementById('page-title');
const pageTaglineElement = document.getElementById('page-tagline');
const pageUpdatedElement = document.getElementById('page-updated');
const pageBodyElement = document.getElementById('page-body');
const backLinkElement = document.querySelector('.backlink');
const languageLabelElement = document.querySelector('label[for="lang"]');
const footerNavElement = document.querySelector('.footnav');
const footerNoteElement = document.getElementById('footer-note');

// Keep the initial static English markup so switching back from another language restores it cleanly.
const englishSnapshot = {
  documentTitle: document.title,
  title: pageTitleElement?.textContent ?? '',
  tagline: pageTaglineElement?.textContent ?? '',
  updated: pageUpdatedElement?.textContent ?? '',
  bodyHtml: pageBodyElement?.innerHTML ?? '',
};

let availableCountryFlags = [];
let retrievalDatesByCountry = null;

function updateLanguageFlag(languageCode) {
  if (!languageFlagImage) return;
  const flagCountryCode = LANGUAGE_FLAGS[languageCode];
  if (flagCountryCode && availableCountryFlags.includes(flagCountryCode)) {
    languageFlagImage.src = `${import.meta.env.BASE_URL}flags/${flagCountryCode}.svg`;
    languageFlagImage.hidden = false;
  } else {
    languageFlagImage.hidden = true;
    languageFlagImage.removeAttribute('src');
  }
}

function updateNavigationLinks(languageCode) {
  const languageQuery = languageCode === 'en' ? '' : `?lang=${languageCode}`;
  const messages = LOCALE_MESSAGES[languageCode];

  for (const anchor of document.querySelectorAll('a[data-page-link]')) {
    const pageKey = anchor.dataset.pageLink;
    if (PAGE_PATHS[pageKey]) {
      anchor.setAttribute('href', `${PAGE_PATHS[pageKey]}${languageQuery}`);
    }
    const messageKey = FOOTER_LINK_MESSAGE_KEYS[pageKey];
    if (messageKey && anchor.closest('.footnav')) {
      anchor.textContent = messages[messageKey];
    }
  }
}

function appendRetrievalDatesToSourceHeadings(languageCode) {
  if (currentPageId !== 'sources' || !retrievalDatesByCountry) return;
  const sourcesContainer = document.getElementById('country-sources');
  if (!sourcesContainer) return;

  const retrievedLabel = RETRIEVED_DATE_LABELS[languageCode] ?? RETRIEVED_DATE_LABELS.en;
  for (const heading of sourcesContainer.querySelectorAll('h3')) {
    const baseHeading = heading.textContent.replace(/\s+-\s+.*$/, '');
    const codeMatch = baseHeading.match(/\(([A-Z]{2})\)\s*$/);
    if (!codeMatch) continue;
    const retrievedDate = retrievalDatesByCountry[codeMatch[1]];
    if (retrievedDate) {
      heading.textContent = `${baseHeading} - ${retrievedLabel} ${retrievedDate}`;
    }
  }
}

async function applyLanguage(requestedLanguage, shouldUpdateUrl = false) {
  const languageCode = LANGS.includes(requestedLanguage) ? requestedLanguage : 'en';
  const messages = LOCALE_MESSAGES[languageCode] ?? en;

  document.documentElement.lang = languageCode;
  if (languageSelect) languageSelect.value = languageCode;
  updateLanguageFlag(languageCode);

  if (backLinkElement) backLinkElement.textContent = `\u2190 ${messages.backToWriter}`;
  if (languageLabelElement) languageLabelElement.textContent = messages.language;
  if (footerNavElement) footerNavElement.setAttribute('aria-label', messages.sitePages);
  if (footerNoteElement) footerNoteElement.textContent = messages.aboutIndependent;

  if (languageCode === 'en') {
    document.title = englishSnapshot.documentTitle;
    if (pageTitleElement) pageTitleElement.textContent = englishSnapshot.title;
    if (pageTaglineElement) pageTaglineElement.textContent = englishSnapshot.tagline;
    if (pageUpdatedElement) pageUpdatedElement.textContent = englishSnapshot.updated;
    if (pageBodyElement) pageBodyElement.innerHTML = englishSnapshot.bodyHtml;
  } else if (PAGE_TRANSLATION_LOADERS[currentPageId]) {
    const translations = (await PAGE_TRANSLATION_LOADERS[currentPageId]()).default;
    const localizedPage = translations[languageCode];
    if (localizedPage) {
      document.title = localizedPage.docTitle;
      if (pageTitleElement) pageTitleElement.textContent = localizedPage.title;
      if (pageTaglineElement) pageTaglineElement.textContent = localizedPage.tagline;
      if (pageUpdatedElement && localizedPage.updated) {
        pageUpdatedElement.textContent = localizedPage.updated;
      }
      if (pageBodyElement) pageBodyElement.innerHTML = localizedPage.body;
    }
  }

  updateNavigationLinks(languageCode);
  appendRetrievalDatesToSourceHeadings(languageCode);

  if (shouldUpdateUrl) {
    const nextUrl = new URL(location.href);
    if (languageCode === 'en') {
      nextUrl.searchParams.delete('lang');
    } else {
      nextUrl.searchParams.set('lang', languageCode);
    }
    history.replaceState(null, '', nextUrl.pathname + nextUrl.search);
  }
}

const queryLanguage = new URLSearchParams(location.search).get('lang');
const initialLanguage = LANGS.includes(queryLanguage)
  ? queryLanguage
  : detectLanguage(navigator.languages ?? [navigator.language]);

languageSelect?.addEventListener('change', (event) => {
  applyLanguage(event.target.value, true);
});

fetch(`${import.meta.env.BASE_URL}flags/index.json`, { credentials: 'omit' })
  .then((response) => (response.ok ? response.json() : null))
  .then((flagManifest) => {
    if (flagManifest?.countries) {
      availableCountryFlags = flagManifest.countries;
      updateLanguageFlag(languageSelect?.value || initialLanguage);
    }
  })
  .catch(() => {});

if (currentPageId === 'sources') {
  fetch(`${import.meta.env.BASE_URL}data/v1/countries.json`, { credentials: 'omit' })
    .then((response) => (response.ok ? response.json() : null))
    .then((countries) => {
      if (Array.isArray(countries)) {
        retrievalDatesByCountry = Object.fromEntries(
          countries
            .map((country) => [country.code, country.generatedAt?.slice(0, 10)])
            .filter(([, date]) => Boolean(date)),
        );
        appendRetrievalDatesToSourceHeadings(languageSelect?.value || initialLanguage);
      }
    })
    .catch(() => {});
}

applyLanguage(initialLanguage, false);
