<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from './lib/api.js';
import { LANGS, buildLetter, mailtoUrl } from './lib/letter.js';
import { detectCountry } from './lib/detect.js';
import {
  makeSavedId,
  loadSavedLetters,
  saveLetter,
  deleteSavedLetter,
  clearSavedLetters,
} from './lib/storage.js';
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

const step = ref(1);
const country = ref('');
const region = ref('');
const concernCode = ref('');
const filter = ref('');
const selectedRepId = ref('');
const sender = ref({ name: '', email: '', phone: '' });
const savedLetters = ref([]);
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
  savedLetters.value = loadSavedLetters();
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
  region.value = ''; reps.value = []; selectedRepId.value = ''; regions.value = [];
  if (cc) regions.value = await api.regions(cc);
});
watch(region, async (r) => {
  reps.value = []; selectedRepId.value = ''; filter.value = '';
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

const selectedRep = computed(() => reps.value.find((r) => r.id === selectedRepId.value) ?? null);
const ready = computed(() => Boolean(sender.value.name.trim() && selectedRep.value && concern.value));

const stepTitles = computed(() => [t('step1'), t('step2'), t('step3'), t('step4'), t('step5')]);
const maxReachableStep = computed(() => {
  if (!country.value || !region.value) return 1;
  if (!concernCode.value) return 2;
  if (!selectedRep.value) return 3;
  if (!sender.value.name.trim()) return 4;
  return 5;
});
const canNext = computed(() => {
  if (step.value === 1) return Boolean(country.value && region.value);
  if (step.value === 2) return Boolean(concernCode.value);
  if (step.value === 3) return Boolean(selectedRep.value);
  if (step.value === 4) return Boolean(sender.value.name.trim());
  return false;
});
function goToStep(n) {
  if (n >= 1 && n <= maxReachableStep.value) step.value = n;
}
function nextStep() {
  if (canNext.value && step.value < 5) step.value += 1;
}
function prevStep() {
  if (step.value > 1) step.value -= 1;
}

// Until the sender has filled things in, the letter is shown with [bracketed placeholders].
const placeholderRep = computed(() => ({ id: '_ph', name: t('phRecipient'), familyName: t('phRecipient'), gender: 'N' }));
const make = (rep, senderInfo) => buildLetter({
  templates: content.value.templates, concern: concern.value, lang: lang.value, rep, sender: senderInfo,
  regionName: regionName.value || t('phRegion'), countryName: country.value ? countryName(country.value) : t('phCountry'),
});
const currentLetter = computed(() => (ready.value ? make(selectedRep.value, sender.value) : null));
const preview = computed(() => (!content.value || !concern.value ? null : currentLetter.value
  ?? make(selectedRep.value ?? placeholderRep.value, { ...sender.value, name: sender.value.name.trim() || t('phName') })));

const currentSavedId = computed(() => (selectedRep.value && concern.value ? makeSavedId(selectedRep.value, concern.value.code, lang.value) : ''));
const isCurrentSaved = computed(() => Boolean(currentSavedId.value && savedLetters.value.some((x) => x.id === currentSavedId.value)));
const savedRepIds = computed(() => new Set(savedLetters.value.filter((x) => x.concernCode === concernCode.value).map((x) => x.rep.id)));

function buildSavedEntry() {
  if (!ready.value || !currentLetter.value) return null;
  const r = selectedRep.value;
  return {
    id: makeSavedId(r, concern.value.code, lang.value),
    savedAt: new Date().toISOString(),
    lang: lang.value,
    country: country.value,
    concernCode: concern.value.code,
    concernName: concern.value.name[lang.value],
    rep: {
      id: r.id,
      name: r.name,
      role: r.role,
      body: r.body,
      email: r.email ?? null,
      contactUrl: r.contactUrl ?? null,
      website: r.website ?? null,
      postalAddress: r.postalAddress ?? null,
    },
    letter: currentLetter.value,
  };
}

function saveCurrent() {
  const entry = buildSavedEntry();
  if (!entry) return;
  savedLetters.value = saveLetter(savedLetters.value, entry);
  flash('saved');
}

function saveAndWriteAnother() {
  const entry = buildSavedEntry();
  if (entry) savedLetters.value = saveLetter(savedLetters.value, entry);
  selectedRepId.value = '';
  filter.value = '';
  step.value = 3;
  window.scrollTo?.({ top: 0, behavior: 'smooth' });
}

function removeSaved(id) {
  savedLetters.value = deleteSavedLetter(savedLetters.value, id);
}

function clearAllSaved() {
  savedLetters.value = clearSavedLetters();
}

async function makePdf(items, pdfCountry = country.value) {
  const { buildPdf } = await import('./lib/pdf.js'); // loaded on demand to keep first paint small
  return buildPdf(items, {
    lang: lang.value,
    dateText: new Date().toLocaleDateString(lang.value, { dateStyle: 'long' }),
    pageSize: ['US', 'CA'].includes(pdfCountry) ? 'letter' : 'a4',
  });
}
async function downloadPdf() {
  if (!ready.value) return;
  (await makePdf([{ rep: selectedRep.value, letter: currentLetter.value }])).save('letter.pdf');
}
async function openPdf() {
  if (!ready.value) return;
  window.open((await makePdf([{ rep: selectedRep.value, letter: currentLetter.value }])).output('bloburl'), '_blank', 'noopener');
}
async function downloadSavedPdf(item) {
  (await makePdf([{ rep: item.rep, letter: item.letter }], item.country)).save('letter.pdf');
}
async function downloadAllSavedPdf() {
  if (!savedLetters.value.length) return;
  const cc = country.value || savedLetters.value[0].country;
  (await makePdf(savedLetters.value.map((x) => ({ rep: x.rep, letter: x.letter })), cc)).save('letters.pdf');
}

async function copyCurrentLetter() {
  if (currentLetter.value && await copyText(currentLetter.value.text)) flash('letter');
}
async function copySavedLetter(item) {
  if (await copyText(item.letter.text)) flash(`saved-${item.id}`);
}
function flash(key) { copied.value = key; setTimeout(() => { if (copied.value === key) copied.value = ''; }, 2000); }

const shareUrl = computed(() => `${location.origin}/`);
const targets = computed(() => shareTargets(shareUrl.value, t('shareText')));
const canNativeShare = typeof navigator !== 'undefined' && !!navigator.share;
async function copyLink() { if (await copyText(shareUrl.value)) flash('link'); }
const mailto = (rep, letter) => mailtoUrl(rep.email, letter.subject, letter.text);
const pageUrl = (file) => `${BASE}${file}${lang.value === 'en' ? '' : `?lang=${lang.value}`}`;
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
      <nav class="stepper" :aria-label="t('stepOf', { current: step, total: 5 })">
        <p class="step-status">{{ t('stepOf', { current: step, total: 5 }) }}</p>
        <ol class="stepper-list">
          <li v-for="(label, idx) in stepTitles" :key="idx">
            <button
              type="button"
              class="step-btn"
              :class="{ active: step === idx + 1, done: idx + 1 < step }"
              :aria-current="step === idx + 1 ? 'step' : undefined"
              :disabled="idx + 1 > maxReachableStep"
              @click="goToStep(idx + 1)"
            >
              <span class="step-num">{{ idx + 1 }}</span>
              <span class="step-label">{{ label }}</span>
            </button>
          </li>
        </ol>
      </nav>

      <section v-if="step === 1" class="card wizard-card">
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
        <div class="wizard-nav">
          <span></span>
          <button type="button" :disabled="!canNext" @click="nextStep">{{ t('next') }}<Icon name="arrowRight" class="icon-end" /></button>
        </div>
      </section>

      <section v-else-if="step === 2" class="card wizard-card">
        <h2><Icon name="doc" />2. {{ t('step2') }}</h2>
        <label for="concern">{{ t('concern') }}</label>
        <FlagSelect :flag="concernFlag" :fallback-icon="concernFlag ? '' : 'pin'">
          <select id="concern" v-model="concernCode">
            <option v-for="c in concerns" :key="c.code" :value="c.code">{{ c.name[lang] }}</option>
          </select>
        </FlagSelect>
        <p class="note"><Icon name="info" />{{ t('asOf', { date: content.concerns.asOf }) }}</p>
        <div class="wizard-nav">
          <button type="button" class="secondary" @click="prevStep"><Icon name="arrowLeft" />{{ t('back') }}</button>
          <button type="button" :disabled="!canNext" @click="nextStep">{{ t('next') }}<Icon name="arrowRight" class="icon-end" /></button>
        </div>
      </section>

      <section v-else-if="step === 3" class="card wizard-card">
        <h2><Icon name="users" />3. {{ t('step3') }}</h2>
        <p class="note">{{ t('chooseOne') }}</p>
        <label for="filter" class="sr">{{ t('filter') }}</label>
        <input id="filter" type="text" v-model="filter" :placeholder="t('filter')" autocomplete="off" />
        <div class="replist" role="radiogroup" :aria-label="t('step3')">
          <p v-if="!groups.length" class="note pad">{{ t('noReps') }}</p>
          <template v-for="g in groups" :key="g.key">
            <h3><Icon :name="KIND_ICON[g.key]" />{{ t(g.key) }}</h3>
            <label v-for="r in g.items" :key="r.id" class="rep">
              <input type="radio" name="rep" :value="r.id" v-model="selectedRepId" />
              <span class="rep-info">
                <span class="rep-head">
                  <span>{{ r.name }}</span>
                  <span v-if="savedRepIds.has(r.id)" class="badge"><Icon name="check" />{{ t('repSavedTag') }}</span>
                </span>
                <span class="sub">{{ [r.role, r.district, r.party].filter(Boolean).join(' · ') }}</span>
              </span>
            </label>
          </template>
        </div>
        <p class="note"><Icon name="info" />{{ t('dataNote', { date: dataDate }) }}</p>
        <div class="wizard-nav">
          <button type="button" class="secondary" @click="prevStep"><Icon name="arrowLeft" />{{ t('back') }}</button>
          <button type="button" :disabled="!canNext" @click="nextStep">{{ t('next') }}<Icon name="arrowRight" class="icon-end" /></button>
        </div>
      </section>

      <section v-else-if="step === 4" class="card wizard-card">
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
        <div class="wizard-nav">
          <button type="button" class="secondary" @click="prevStep"><Icon name="arrowLeft" />{{ t('back') }}</button>
          <button type="button" :disabled="!canNext" @click="nextStep">{{ t('next') }}<Icon name="arrowRight" class="icon-end" /></button>
        </div>
      </section>

      <section v-else class="card wizard-card">
        <h2><Icon name="mail" />5. {{ t('step5') }}</h2>
        <p v-if="!ready" class="note"><Icon name="info" />{{ t('needName') }}</p>
        <p v-else class="note">{{ t('previewFor', { name: selectedRep.name }) }}</p>
        <div v-if="preview" class="preview" :class="{ draft: !ready }">
          <p class="fixed">{{ preview.greeting }}</p>
          <p class="fixed body">{{ preview.paragraphs.join('\n\n') }}</p>
          <p class="fixed">{{ preview.closing }}<br />{{ preview.signature.join('\n') }}</p>
        </div>
        <template v-if="ready">
          <div class="actions">
            <button type="button" @click="saveAndWriteAnother"><Icon name="plus" />{{ t('saveAndAnother') }}</button>
            <button type="button" class="secondary" :disabled="isCurrentSaved" @click="saveCurrent">
              <Icon :name="isCurrentSaved ? 'check' : 'bookmark'" />{{ isCurrentSaved ? t('saved') : t('saveLetter') }}
            </button>
            <span v-if="copied === 'saved'" class="ok" role="status"><Icon name="check" />{{ t('saved') }}</span>
          </div>

          <div class="actions">
            <button type="button" class="secondary" @click="downloadPdf"><Icon name="download" />{{ t('pdf') }}</button>
            <button type="button" class="secondary" @click="openPdf"><Icon name="external" />{{ t('pdfOpen') }}</button>
            <button type="button" class="secondary" @click="copyCurrentLetter"><Icon name="copy" />{{ t('copy') }}</button>
            <span v-if="copied === 'letter'" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
          </div>

          <h3 class="spaced">{{ t('sendSingle') }}</h3>
          <ul class="send">
            <li>
              <span>{{ selectedRep.name }}<span class="note"> · {{ selectedRep.role }}</span></span>
              <span class="actions tight">
                <a v-if="selectedRep.email" class="btn" :href="mailto(selectedRep, currentLetter)"><Icon name="mail" />{{ t('emailThem') }}</a>
                <template v-else-if="selectedRep.contactUrl || selectedRep.website">
                  <button type="button" class="secondary" @click="copyCurrentLetter"><Icon name="copy" />{{ t('copy') }}</button>
                  <a class="btn" :href="selectedRep.contactUrl || selectedRep.website" target="_blank" rel="noopener noreferrer">
                    <Icon name="external" />{{ selectedRep.contactUrl ? t('contactForm') : t('website') }}
                  </a>
                </template>
                <span v-else class="note"><Icon name="warn" />{{ t('noContact') }}</span>
              </span>
            </li>
          </ul>
          <p class="note" v-if="!selectedRep.email && (selectedRep.contactUrl || selectedRep.website)"><Icon name="info" />{{ t('contactFormHint') }}</p>

          <details class="sources">
            <summary><Icon name="book" />{{ t('sources') }}</summary>
            <ul>
              <li v-for="s in concern.sources" :key="s.url"><a :href="s.url" target="_blank" rel="noopener noreferrer"><Icon :name="s.id === 'email' ? 'mail' : s.id" />{{ s.label }}</a></li>
            </ul>
          </details>
        </template>
        <div class="wizard-nav">
          <button type="button" class="secondary" @click="prevStep"><Icon name="arrowLeft" />{{ t('back') }}</button>
          <span></span>
        </div>
      </section>

      <section v-if="savedLetters.length" class="card saved-card">
        <h2><Icon name="bookmark" />{{ t('savedLettersTitle', { n: savedLetters.length }) }}</h2>
        <p class="note"><Icon name="lock" />{{ t('savedLettersNote') }}</p>
        <div class="actions">
          <button type="button" @click="downloadAllSavedPdf"><Icon name="download" />{{ t('downloadAllPdf') }}</button>
          <button type="button" class="secondary" @click="clearAllSaved"><Icon name="trash" />{{ t('clearAll') }}</button>
        </div>
        <ul class="saved-list">
          <li v-for="item in savedLetters" :key="item.id">
            <div class="saved-row">
              <div>
                <strong>{{ item.rep.name }}</strong>
                <span class="note"> · {{ item.rep.role }} · {{ item.concernName }}</span>
              </div>
              <div class="actions tight">
                <a v-if="item.rep.email" class="btn" :href="mailto(item.rep, item.letter)"><Icon name="mail" />{{ t('emailThem') }}</a>
                <a v-else-if="item.rep.contactUrl || item.rep.website" class="btn" :href="item.rep.contactUrl || item.rep.website" target="_blank" rel="noopener noreferrer">
                  <Icon name="external" />{{ item.rep.contactUrl ? t('contactForm') : t('website') }}
                </a>
                <button type="button" class="secondary" @click="copySavedLetter(item)"><Icon name="copy" />{{ t('copy') }}</button>
                <button type="button" class="secondary" @click="downloadSavedPdf(item)"><Icon name="download" />{{ t('pdf') }}</button>
                <button type="button" class="secondary" @click="removeSaved(item.id)"><Icon name="trash" />{{ t('deleteLetter') }}</button>
                <span v-if="copied === `saved-${item.id}`" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
              </div>
            </div>
            <details class="saved-preview">
              <summary>{{ t('viewLetter') }}</summary>
              <pre class="saved-text">{{ item.letter.text }}</pre>
            </details>
          </li>
        </ul>
      </section>

      <section class="card">
        <h2><Icon name="share" />{{ t('shareTitle') }}</h2>
        <div class="share">
          <button v-if="canNativeShare" type="button" @click="nativeShare(shareUrl, t('title'), t('shareText'))"><Icon name="share" />{{ t('shareNative') }}</button>
          <a v-for="s in targets" :key="s.id" class="btn secondary" :href="s.href" target="_blank" rel="noopener noreferrer"><Icon :name="s.id === 'email' ? 'mail' : s.id" />{{ s.label }}</a>
          <button type="button" class="secondary" @click="copyLink"><Icon name="link" />{{ t('copyLink') }}</button>
          <span v-if="copied === 'link'" class="ok" role="status"><Icon name="check" />{{ t('copied') }}</span>
        </div>
      </section>
      <footer class="card about">
        <h2><Icon name="info" />{{ t('aboutTitle') }}</h2>
        <p>{{ t('aboutIndependent') }}</p>
        <p>{{ t('aboutPrivacy') }}</p>
        <p>{{ t('aboutFacts', { date: content.concerns.asOf }) }}</p>
        <nav class="footnav" :aria-label="t('sitePages')">
          <a :href="pageUrl('privacy.html')">{{ t('privacyPolicy') }}</a>
          <a :href="pageUrl('terms.html')">{{ t('termsOfUse') }}</a>
          <a :href="pageUrl('support.html')">{{ t('supportFaq') }}</a>
          <a :href="pageUrl('sources.html')">{{ t('sourcesAttributions') }}</a>
          <a :href="`${BASE}flags/ATTRIBUTION.md`" target="_blank" rel="noopener noreferrer">{{ t('flagCredits') }}</a>
        </nav>
      </footer>
    </template>
  </main>
</template>
