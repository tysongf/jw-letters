// Browser-only detection. Nothing is sent anywhere. Region is never guessed.
import { LANGS } from './letter.js';

const CA_ZONES = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Glace_Bay|Whitehorse|Yellowknife|Iqaluit|Rankin_Inlet|Cambridge_Bay|Thunder_Bay|Nipigon|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Inuvik|Goose_Bay|Pangnirtung|Rainy_River|Resolute|Atikokan|Blanc-Sablon|Creston)$/;

export function detectLanguage(navLanguages = []) {
  for (const tag of navLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (LANGS.includes(base)) return base;
  }
  return 'en';
}

/** @param {string[]} supported ISO country codes that have data */
export function detectCountry(navLanguages, timeZone, supported) {
  for (const tag of navLanguages) {
    const region = tag.split('-')[1]?.toUpperCase();
    if (region && supported.includes(region)) return region;
  }
  const tz = timeZone || '';
  let guess = null;
  if (CA_ZONES.test(tz)) guess = 'CA';
  else if (tz.startsWith('Australia/')) guess = 'AU';
  else if (tz === 'Europe/London') guess = 'GB';
  else if (tz === 'Europe/Berlin') guess = 'DE';
  else if (tz.startsWith('America/') || tz.startsWith('Pacific/Honolulu')) guess = 'US';
  return guess && supported.includes(guess) ? guess : null;
}
