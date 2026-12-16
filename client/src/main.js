import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import App from './App.vue';
import en from './locales/en.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import es from './locales/es.json';
import { detectLanguage } from './lib/detect.js';
import './style.css';

export const i18n = createI18n({
  legacy: false,
  locale: detectLanguage(navigator.languages ?? [navigator.language]),
  fallbackLocale: 'en',
  messages: { en, fr, de, es },
});
createApp(App).use(i18n).mount('#app');
