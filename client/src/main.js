import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import App from './App.vue';
import { detectLanguage } from './lib/detect.js';
import { LANGS } from './lib/letter.js';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import './style.css';

const requestedLanguage = new URLSearchParams(location.search).get('lang');
const browserLanguages = navigator.languages ?? [navigator.language];
const initialLocale = LANGS.includes(requestedLanguage)
  ? requestedLanguage
  : detectLanguage(browserLanguages);

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'en',
  messages: { en, fr, de, es },
});

createApp(App).use(i18n).mount('#app');
