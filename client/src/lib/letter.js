// Pure letter-generation functions (no DOM, no network).
// All template text and facts come from `data/letter-templates.json` and `data/concerns.json`.
// IMPORTANT: The Android app (`LetterBuilder.kt`) ports this exact logic.
// After any change here, run `npm run golden -w client` and update the Kotlin port to match.

export const LANGS = ['en', 'fr', 'de', 'es'];

/**
 * Replaces `{placeholder}` tokens using the provided map. Unknown placeholders are left untouched.
 * @param {string} template
 * @param {Record<string, string>} values
 * @returns {string}
 */
function replacePlaceholders(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

/**
 * Builds the localized salutation line for a recipient.
 * English uses the full name; French, German, and Spanish use the family name after the honorific.
 * @param {object} languageTemplate
 * @param {{ name: string, familyName?: string | null, gender?: string | null }} representative
 * @param {string} languageCode
 * @returns {string}
 */
export function greetingFor(languageTemplate, representative, languageCode) {
  const genderKey = representative.gender === 'F' ? 'F' : representative.gender === 'M' ? 'M' : 'N';
  const addresseeName =
    languageCode === 'en'
      ? representative.name
      : representative.familyName || representative.name;

  return replacePlaceholders(languageTemplate.greeting[genderKey], { name: addresseeName });
}

/**
 * Classifies a recipient so the closing request matches their role.
 * Returns `null` when category is unknown (for example, the draft preview placeholder),
 * which falls back to the generic request paragraph.
 * @param {{ category?: string | null, level?: string | null }} representative
 * @returns {'executive' | 'national' | 'regional' | null}
 */
export function recipientKind(representative) {
  if (representative.category === 'executive') return 'executive';
  if (representative.category === 'legislator') {
    return representative.level === 'regional' ? 'regional' : 'national';
  }
  return null;
}

/**
 * Assembles a complete letter object and plain-text version for one recipient.
 * @param {object} params
 * @param {object} params.templates Contents of `data/letter-templates.json`
 * @param {object} params.concern One entry from `data/concerns.json`
 * @param {string} params.lang Language code (`en`, `fr`, `de`, or `es`)
 * @param {object} params.rep Recipient record
 * @param {{ name: string, email?: string, phone?: string }} params.sender Sender contact details
 * @param {string} params.regionName Human-readable state/province/region name
 * @param {string} params.countryName Localized name of the sender's country
 * @returns {{
 *   subject: string,
 *   greeting: string,
 *   paragraphs: string[],
 *   closing: string,
 *   signature: string[],
 *   sources: { label: string, url: string }[],
 *   sourcesLabel: string,
 *   text: string,
 * }}
 */
export function buildLetter({ templates, concern, lang, rep, sender, regionName, countryName }) {
  const resolvedLanguage = templates.languages[lang] ? lang : 'en';
  const languageTemplate = templates.languages[resolvedLanguage];

  const templateVariables = {
    region: regionName,
    country: countryName,
    in: concern.in[resolvedLanguage],
    gov: concern.gov[resolvedLanguage],
    ask: concern.ask[resolvedLanguage],
  };

  const formattedCounts = Object.fromEntries(
    Object.entries(concern.counts).map(([key, count]) => [key, String(count)]),
  );

  const kind = recipientKind(rep);
  const requestTemplate = languageTemplate.recipient?.[kind] ?? languageTemplate.ask;

  const paragraphs = [
    `${replacePlaceholders(languageTemplate.intro, templateVariables)} ${replacePlaceholders(languageTemplate.concern, templateVariables)}`,
    ...concern.facts[resolvedLanguage].map((fact) => replacePlaceholders(fact, formattedCounts)),
    concern.legal[resolvedLanguage],
    replacePlaceholders(requestTemplate, templateVariables),
    languageTemplate.thanks,
  ];

  const signature = [sender.name.trim()];
  if (sender.email?.trim()) signature.push(sender.email.trim());
  if (sender.phone?.trim()) signature.push(sender.phone.trim());

  const greeting = greetingFor(languageTemplate, rep, resolvedLanguage);
  const subject = replacePlaceholders(languageTemplate.subject, templateVariables);
  const sources = concern.sources.map(({ label, url }) => ({ label, url }));

  const text = [
    greeting,
    '',
    ...paragraphs.flatMap((paragraph) => [paragraph, '']),
    languageTemplate.closing,
    ...signature,
    '',
    languageTemplate.sources,
    ...sources.map((source) => `- ${source.label}: ${source.url}`),
  ].join('\n');

  return {
    subject,
    greeting,
    paragraphs,
    closing: languageTemplate.closing,
    signature,
    sources,
    sourcesLabel: languageTemplate.sources,
    text,
  };
}

/**
 * Builds a properly percent-encoded `mailto:` URL while keeping the `@` literal in the address.
 * @param {string} emailAddress
 * @param {string} subject
 * @param {string} body
 * @returns {string}
 */
export function mailtoUrl(emailAddress, subject, body) {
  const encodedRecipient = encodeURIComponent(emailAddress).replace(/%40/g, '@');
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  return `mailto:${encodedRecipient}?subject=${encodedSubject}&body=${encodedBody}`;
}
