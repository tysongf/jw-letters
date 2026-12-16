import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import App from './App.vue';
import en from './locales/en.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import es from './locales/es.json';
import { detectLanguage } from './lib/detect.js';
import { LANGS } from './lib/letter.js';
import './style.css';

const langParam = new URLSearchParams(location.search).get('lang');
const initialLocale = LANGS.includes(langParam)
  ? langParam
  : detectLanguage(navigator.languages ?? [navigator.language]);

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'en',
  messages: { en, fr, de, es },
});
createApp(App).use(i18n).mount('#app');
