// Browser-only language and country suggestion.
// Nothing is sent over the network, and the user's region (state/province) is never guessed.
import { LANGS } from './letter.js';

const CANADIAN_TIME_ZONES = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Glace_Bay|Whitehorse|Yellowknife|Iqaluit|Rankin_Inlet|Cambridge_Bay|Thunder_Bay|Nipigon|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Inuvik|Goose_Bay|Pangnirtung|Rainy_River|Resolute|Atikokan|Blanc-Sablon|Creston)$/;

/**
 * Picks the first supported UI language from the browser's preferred language tags.
 * Falls back to English (`'en'`).
 * @param {string[]} [browserLanguages]
 * @returns {string}
 */
export function detectLanguage(browserLanguages = []) {
  for (const languageTag of browserLanguages) {
    const baseLanguage = languageTag.toLowerCase().split('-')[0];
    if (LANGS.includes(baseLanguage)) {
      return baseLanguage;
    }
  }
  return 'en';
}

/**
 * Suggests a supported ISO country code from browser language tags or the IANA time zone.
 * Returns `null` when no supported country can be suggested safely.
 * @param {string[]} browserLanguages
 * @param {string | null | undefined} timeZone
 * @param {string[]} supportedCountryCodes
 * @returns {string | null}
 */
export function detectCountry(browserLanguages, timeZone, supportedCountryCodes) {
  for (const languageTag of browserLanguages) {
    const tagRegion = languageTag.split('-')[1]?.toUpperCase();
    if (tagRegion && supportedCountryCodes.includes(tagRegion)) {
      return tagRegion;
    }
  }

  const zone = timeZone || '';
  let suggestedCountry = null;

  if (CANADIAN_TIME_ZONES.test(zone)) {
    suggestedCountry = 'CA';
  } else if (zone.startsWith('Australia/')) {
    suggestedCountry = 'AU';
  } else if (zone === 'Europe/London') {
    suggestedCountry = 'GB';
  } else if (zone === 'Europe/Berlin') {
    suggestedCountry = 'DE';
  } else if (zone.startsWith('America/') || zone.startsWith('Pacific/Honolulu')) {
    suggestedCountry = 'US';
  }

  return suggestedCountry && supportedCountryCodes.includes(suggestedCountry)
    ? suggestedCountry
    : null;
}
