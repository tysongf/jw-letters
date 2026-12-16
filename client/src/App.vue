<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from './lib/api.js';
import { LANGS, buildLetter, mailtoUrl } from './lib/letter.js';
import { detectCountry } from './lib/detect.js';
import Icon from './components/Icon.vue';
import FlagSelect from './components/FlagSelect.vue';
import { shareTargets, nativeShare, copyText } from './lib/share.js';

const { t, locale } = useI18n();

const KIND_ICON = { executive: 'landmark', national: 'flag', regional: 'pin' };
const LANG_NAMES = { en: 'English', fr: 'Français', de: 'Deutsch', es: 'Español' };
// Flat SVG flags live in public/flags (built by `npm run flags:build`); index.json says which exist.
// Language flags are a convention, not a claim: the language name is always written out.
const LANG_FLAG = { en: 'GB', fr: 'FR', de: 'DE', es: 'ES' };
const BASE = import.meta.env.BASE_URL;
const flagIndex = ref({ countries: [], regions: {} });
const flagUrl = (cc, rg) => {
  if (!rg) return flagIndex.value.countries.includes(cc) ? `${import.meta.env.BASE_URL}flags/${cc}.svg` : '';
  const file = flagIndex.value.regions[cc]?.find((f) => f.slice(0, f.lastIndexOf('.')) === rg);
  return file ? `${import.meta.env.BASE_URL}flags/${cc}/${file}` : '';
};
const langFlag = computed(() => flagUrl(LANG_FLAG[lang.value]));
const countryFlag = computed(() => flagUrl(country.value));
const regionFlag = computed(() => flagUrl(country.value, region.value));
const concernFlag = computed(() => flagUrl(concernCode.value));

const loading = ref(true);
const error = ref(false);
const countries = ref([]);
const content = ref(null);
const regions = ref([]);
const reps = ref([]);

const country = ref('');
const region = ref('');
const concernCode = ref('');
const filter = ref('');
const selected = ref(new Set());
const sender = ref({ name: '', email: '', phone: '' });
const copied = ref('');
const detected = ref(false);

const lang = computed({ get: () => locale.value, set: (v) => (locale.value = v) });
watch(lang, (l) => { document.documentElement.lang = l; }, { immediate: true });

const countryName = (code) => {
  try { return new Intl.DisplayNames([lang.value], { type: 'region' }).of(code) ?? code; } catch { return code; }
};
const countryOptions = computed(() =>
  countries.value.map((c) => ({ code: c.code, name: countryName(c.code) })).sort((a, b) => a.name.localeCompare(b.name, lang.value)));
const regionName = computed(() => regions.value.find((r) => r.code === region.value)?.name ?? '');
const concerns = computed(() => content.value?.concerns.concerns ?? []);
const concern = computed(() => concerns.value.find((c) => c.code === concernCode.value));
const dataDate = computed(() => countries.value.find((c) => c.code === country.value)?.generatedAt?.slice(0, 10) ?? '');

onMounted(async () => {
  fetch(`${import.meta.env.BASE_URL}flags/index.json`, { credentials: 'omit' }).then((x) => x.json()).then((x) => { flagIndex.value = x; }).catch(() => {});
  try {
    const [cs, ct] = await Promise.all([api.countries(), api.content()]);
    countries.value = cs;
    content.value = ct;
    concernCode.value = ct.concerns.concerns[0]?.code ?? '';
    const guess = detectCountry(navigator.languages ?? [navigator.language],
      Intl.DateTimeFormat().resolvedOptions().timeZone, cs.map((c) => c.code));
    if (guess) { country.value = guess; detected.value = true; }
  } catch { error.value = true; } finally { loading.value = false; }
});

watch(country, async (cc) => {
  region.value = ''; reps.value = []; selected.value = new Set(); regions.value = [];
  if (cc) regions.value = await api.regions(cc);
});
watch(region, async (r) => {
  reps.value = []; selected.value = new Set(); filter.value = '';
  if (r) reps.value = await api.reps(country.value, r);
});

const filteredReps = computed(() => {
  const q = filter.value.trim().toLowerCase();
  if (!q) return reps.value;
  return reps.value.filter((r) => [r.name, r.party, r.district, r.role, r.body].some((v) => v?.toLowerCase().includes(q)));
});
const groups = computed(() => [
  { key: 'executive', items: filteredReps.value.filter((r) => r.category === 'executive') },
  { key: 'national', items: filteredReps.value.filter((r) => r.category !== 'executive' && r.level === 'national') },
  { key: 'regional', items: filteredReps.value.filter((r) => r.category !== 'executive' && r.level === 'regional') },
].filter((g) => g.items.length));

function toggle(id) {
  const s = new Set(selected.value);
  s.has(id) ? s.delete(id) : s.add(id);
  selected.value = s;
}
const selectedReps = computed(() => reps.value.filter((r) => selected.value.has(r.id)));
const ready = computed(() => sender.value.name.trim() && selectedReps.value.length && concern.value);

// Until the sender has filled things in, the letter is shown with [bracketed placeholders].
const placeholderRep = computed(() => ({ id: '_ph', name: t('phRecipient'), familyName: t('phRecipient'), gender: 'N' }));
const make = (rep, senderInfo) => buildLetter({
  templates: content.value.templates, concern: concern.value, lang: lang.value, rep, sender: senderInfo,
  regionName: regionName.value || t('phRegion'), countryName: country.value ? countryName(country.value) : t('phCountry'),
});
const generated = computed(() => (ready.value ? selectedReps.value.map((rep) => ({ rep, letter: make(rep, sender.value) })) : []));
const previewBase = computed(() => (!content.value || !concern.value ? null : generated.value[0]?.letter
  ?? make(selectedReps.value[0] ?? placeholderRep.value, { ...sender.value, name: sender.value.name.trim() || t('phName') })));
const letters = generated;
const preview = previewBase;

async function makePdf() {
  const { buildPdf } = await import('./lib/pdf.js'); // loaded on demand to keep first paint small
  return buildPdf(letters.value, {
    lang: lang.value,
    dateText: new Date().toLocaleDateString(lang.value, { dateStyle: 'long' }),
    pageSize: ['US', 'CA'].includes(country.value) ? 'letter' : 'a4',
  });
}
async function downloadPdf() { (await makePdf()).save('letter.pdf'); }
async function openPdf() { window.open((await makePdf()).output('bloburl'), '_blank', 'noopener'); }

async function copyLetter(i = 0) {
  if (await copyText(letters.value[i].letter.text)) flash(`letter${i}`);
}
function flash(key) { copied.value = key; setTimeout(() => (copied.value = ''), 2000); }

const shareUrl = computed(() => `${location.origin}/`);
const targets = computed(() => shareTargets(shareUrl.value, t('shareText')));
const canNativeShare = typeof navigator !== 'undefined' && !!navigator.share;
async function copyLink() { if (await copyText(shareUrl.value)) flash('link'); }
const mailto = (item) => mailtoUrl(item.rep.email, item.letter.subject, item.letter.text);
</script>

<template>
  <main>
    <div class="langbar">
      <label for="lang"><Icon name="globe" />{{ t('language') }}</label>
      <FlagSelect :flag="langFlag">
        <select id="lang" v-model="lang">
          <option v-for="l in LANGS" :key="l" :value="l">{{ LANG_NAMES[l] }}</option>
        </select>
      </FlagSelect>
    </div>
    <header>
      <h1>{{ t('title') }}</h1>
      <p class="tagline">{{ t('tagline') }}</p>
      <p class="privacy"><Icon name="lock" /><span>{{ t('privacy') }}</span></p>
    </header>

    <p v-if="loading">{{ t('loading') }}</p>
    <p v-else-if="error" role="alert" class="warn"><Icon name="warn" />{{ t('error') }}</p>

    <template v-else>
      <section class="card">
        <h2><Icon name="pin" />1. {{ t('step1') }}</h2>
        <div class="row">
          <div>
            <label for="country">{{ t('country') }}</label>
            <FlagSelect :flag="countryFlag">
              <select id="country" v-model="country">
                <option value="" disabled>{{ t('choose') }}</option>
                <option v-for="c in countryOptions" :key="c.code" :value="c.code">{{ c.name }}</option>
              </select>
            </FlagSelect>
          </div>
          <div>
            <label for="region">{{ t('region') }}</label>
            <FlagSelect :flag="regionFlag">
              <select id="region" v-model="region" :disabled="!regions.length">
                <option value="" disabled>{{ t('choose') }}</option>
                <option v-for="r in regions" :key="r.code" :value="r.code">{{ r.name }}</option>
              </select>
            </FlagSelect>
          </div>
        </div>
        <p v-if="detected" class="note"><Icon name="info" />{{ t('detected') }}</p>
      </section>

      <section class="card">
        <h2><Icon name="doc" />2. {{ t('step2') }}</h2>
        <label for="concern">{{ t('concern') }}</label>
        <FlagSelect :flag="concernFlag" :fallback-icon="concernFlag ? '' : 'pin'">
          <select id="concern" v-model="concernCode">
            <option v-for="c in concerns" :key="c.code" :value="c.code">{{ c.name[lang] }}</option>
          </select>
        </FlagSelect>
        <p class="note"><Icon name="info" />{{ t('asOf', { date: content.concerns.asOf }) }}</p>
      </section>

      <section class="card" v-if="region">
        <h2><Icon name="users" />3. {{ t('step3') }}</h2>
        <label for="filter" class="sr">{{ t('filter') }}</label>
        <input id="filter" type="text" v-model="filter" :placeholder="t('filter')" autocomplete="off" />
        <p class="note" role="status" aria-live="polite"><Icon name="check" />{{ t('selected', { n: selected.size }) }}</p>
        <div class="replist" role="group" :aria-label="t('step3')">
          <p v-if="!groups.length" class="note" style="padding:10px">{{ t('noReps') }}</p>
          <template v-for="g in groups" :key="g.key">
            <h3><Icon :name="KIND_ICON[g.key]" />{{ t(g.key) }}</h3>
            <label v-for="r in g.items" :key="r.id" class="rep">
              <input type="checkbox" :checked="selected.has(r.id)" @change="toggle(r.id)" />
              <span>
                {{ r.name }}
                <span class="sub">{{ [r.role, r.district, r.party].filter(Boolean).join(' · ') }}</span>
              </span>
            </label>
          </template>
        </div>
        <p class="note"><Icon name="info" />{{ t('dataNote', { date: dataDate }) }}</p>
      </section>

      <section class="card" v-if="region">
        <h2><Icon name="user" />4. {{ t('step4') }}</h2>
        <div class="row">
          <div>
            <label for="name">{{ t('name') }} <small>({{ t('required') }})</small></label>
            <input id="name" type="text" v-model="sender.name" autocomplete="name" required />
          </div>
          <div>
            <label for="email">{{ t('email') }} <small>({{ t('optional') }})</small></label>
            <input id="email" type="email" v-model="sender.email" autocomplete="email" />
          </div>
          <div>
            <label for="phone">{{ t('phone') }} <small>({{ t('optional') }})</small></label>
            <input id="phone" type="tel" v-model="sender.phone" autocomplete="tel" />
          </div>
        </div>
      </section>

      <section class="card">
        <h2><Icon name="mail" />{{ region ? 5 : 3 }}. {{ t('step5') }}</h2>
        <p v-if="!ready" class="note"><Icon name="info" />{{ t('needName') }}</p>
        <p v-else class="note">{{ t('previewFor', { name: letters[0].rep.name }) }}</p>
        <div class="preview" :class="{ draft: !ready }">
          <p class="fixed">{{ preview.greeting }}</p>
          <p class="fixed body">{{ preview.paragraphs.join('\n\n') }}</p>
          <p class="fixed">{{ preview.closing }}<br />{{ preview.signature.join('\n') }}</p>
        </div>
        <template v-if="ready">
          <div class="actions">
            <button @click="downloadPdf"><Icon name="download" />{{ t('pdf') }}</button>
            <button class="secondary" @click="openPdf"><Icon name="external" />{{ t('pdfOpen') }}</button>
            <button class="secondary" @click="copyLetter(0)"><Icon name="copy" />{{ t('copy') }}</button>
            <span v-if="copied === 'letter0'" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
          </div>

          <h2 class="spaced"><Icon name="mail" />{{ t('send') }}</h2>
          <ul class="send">
            <li v-for="(item, i) in letters" :key="item.rep.id">
              <span>{{ item.rep.name }}<span class="note"> · {{ item.rep.role }}</span></span>
              <span class="actions tight">
                <a v-if="item.rep.email" class="btn" :href="mailto(item)"><Icon name="mail" />{{ t('emailThem') }}</a>
                <template v-else-if="item.rep.contactUrl || item.rep.website">
                  <button class="secondary" @click="copyLetter(i)"><Icon name="copy" />{{ t('copy') }}</button>
                  <a class="btn" :href="item.rep.contactUrl || item.rep.website" target="_blank" rel="noopener noreferrer">
                    <Icon name="external" />{{ item.rep.contactUrl ? t('contactForm') : t('website') }}
                  </a>
                </template>
                <span v-else class="note"><Icon name="warn" />{{ t('noContact') }}</span>
                <span v-if="copied === `letter${i}` && i > 0" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
              </span>
            </li>
          </ul>
          <p class="note" v-if="letters.some((l) => !l.rep.email && (l.rep.contactUrl || l.rep.website))"><Icon name="info" />{{ t('contactFormHint') }}</p>

          <details class="sources">
            <summary><Icon name="book" />{{ t('sources') }}</summary>
            <ul>
              <li v-for="s in concern.sources" :key="s.url"><a :href="s.url" target="_blank" rel="noopener noreferrer"><Icon :name="s.id === 'email' ? 'mail' : s.id" />{{ s.label }}</a></li>
            </ul>
          </details>
        </template>
      </section>

      <section class="card">
        <h2><Icon name="share" />{{ t('shareTitle') }}</h2>
        <div class="share">
          <button v-if="canNativeShare" @click="nativeShare(shareUrl, t('title'), t('shareText'))"><Icon name="share" />{{ t('shareNative') }}</button>
          <a v-for="s in targets" :key="s.id" class="btn secondary" :href="s.href" target="_blank" rel="noopener noreferrer"><Icon :name="s.id === 'email' ? 'mail' : s.id" />{{ s.label }}</a>
          <button class="secondary" @click="copyLink"><Icon name="link" />{{ t('copyLink') }}</button>
          <span v-if="copied === 'link'" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
        </div>
      </section>
      <footer class="card about">
        <h2><Icon name="info" />{{ t('aboutTitle') }}</h2>
        <p>{{ t('aboutIndependent') }}</p>
        <p>{{ t('aboutPrivacy') }}</p>
        <p>{{ t('aboutFacts', { date: content.concerns.asOf }) }}</p>
        <p><a :href="`${BASE}flags/ATTRIBUTION.md`" target="_blank" rel="noopener noreferrer">{{ t('flagCredits') }}</a></p>
      </footer>
    </template>
  </main>
</template>
