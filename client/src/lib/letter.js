// Pure functions: no DOM, no network. Everything the letter says comes from data/ (via /api/content).

export const LANGS = ['en', 'fr', 'de', 'es'];

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));

export function greetingFor(tpl, rep, lang) {
  const key = rep.gender === 'F' ? 'F' : rep.gender === 'M' ? 'M' : 'N';
  // English uses the full name; the other languages use the family name after Frau/Herr/Madame/señor.
  const name = lang === 'en' ? rep.name : rep.familyName || rep.name;
  return fill(tpl.greeting[key], { name });
}

/**
 * Which kind of recipient this is, from fields the rep dataset already holds. Null when unknown
 * (the placeholder recipient in the preview), which keeps the generic ask.
 */
export function recipientKind(rep) {
  if (rep.category === 'executive') return 'executive';
  if (rep.category === 'legislator') return rep.level === 'regional' ? 'regional' : 'national';
  return null;
}

/**
 * @returns {{subject:string, greeting:string, paragraphs:string[], closing:string,
 *            signature:string[], sources:{label:string,url:string}[], sourcesLabel:string, text:string}}
 */
export function buildLetter({ templates, concern, lang, rep, sender, regionName, countryName }) {
  const tpl = templates.languages[lang] ?? templates.languages.en;
  const L = templates.languages[lang] ? lang : 'en';
  const vars = {
    region: regionName, country: countryName,
    in: concern.in[L], gov: concern.gov[L], ask: concern.ask[L],
  };
  const counts = Object.fromEntries(Object.entries(concern.counts).map(([k, v]) => [k, String(v)]));

  const paragraphs = [
    `${fill(tpl.intro, vars)} ${fill(tpl.concern, vars)}`,
    ...concern.facts[L].map((f) => fill(f, counts)),
    concern.legal[L],
    fill(tpl.recipient?.[recipientKind(rep)] ?? tpl.ask, vars),
    tpl.thanks,
  ];
  const signature = [sender.name.trim()];
  if (sender.email?.trim()) signature.push(sender.email.trim());
  if (sender.phone?.trim()) signature.push(sender.phone.trim());

  const greeting = greetingFor(tpl, rep, L);
  const subject = fill(tpl.subject, vars);
  const sources = concern.sources.map(({ label, url }) => ({ label, url }));
  const text = [
    greeting, '', ...paragraphs.flatMap((p) => [p, '']), tpl.closing, ...signature, '',
    tpl.sources, ...sources.map((s) => `- ${s.label}: ${s.url}`),
  ].join('\n');
  return { subject, greeting, paragraphs, closing: tpl.closing, signature, sources, sourcesLabel: tpl.sources, text };
}

export function mailtoUrl(to, subject, body) {
  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
