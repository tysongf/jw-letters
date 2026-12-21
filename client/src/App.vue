<template>
  <main>
    <TopBar
      :language="selectedLanguage"
      :language-flag="selectedLanguageFlag"
      @update:language="selectedLanguage = $event"
    />

    <AppHeader />

    <p v-if="isLoading">{{ t('loading') }}</p>
    <p v-else-if="hasLoadError" role="alert" class="warn">
      <Icon name="warn" />{{ t('error') }}
    </p>

    <template v-else>
      <WizardStepper
        :active-step="activeStep"
        :max-reachable-step="maxReachableStep"
        :step-titles="stepTitles"
        @select-step="goToStep"
      />

      <LocationStep
        v-if="activeStep === 1"
        v-model:country-code="selectedCountryCode"
        v-model:region-code="selectedRegionCode"
        :country-options="countryOptions"
        :regions="availableRegions"
        :country-flag="selectedCountryFlag"
        :region-flag="selectedRegionFlag"
        :was-location-auto-detected="wasLocationAutoDetected"
        :can-advance="canAdvanceFromCurrentStep"
        @next="goToNextStep"
      />

      <ConcernStep
        v-else-if="activeStep === 2"
        v-model:concern-code="selectedConcernCode"
        :concerns="availableConcerns"
        :language="selectedLanguage"
        :concern-flag="selectedConcernFlag"
        :figures-as-of="letterContent.concerns.asOf"
        :can-advance="canAdvanceFromCurrentStep"
        @back="goToPreviousStep"
        @next="goToNextStep"
      />

      <RepresentativeStep
        v-else-if="activeStep === 3"
        v-model:filter-query="representativeFilter"
        v-model:selected-representative-id="selectedRepresentativeId"
        :representative-groups="representativeGroups"
        :retrieved-date="countryDataRetrievedDate"
        :can-advance="canAdvanceFromCurrentStep"
        @back="goToPreviousStep"
        @next="goToNextStep"
      />

      <SenderStep
        v-else-if="activeStep === 4"
        v-model:sender="senderDetails"
        :can-advance="canAdvanceFromCurrentStep"
        @back="goToPreviousStep"
        @next="goToNextStep"
      />

      <LetterStep
        v-else
        :is-ready="isLetterReady"
        :representative="selectedRepresentative"
        :letter-preview="letterPreview"
        :completed-letter="completedLetter"
        :formatted-date="formattedToday"
        :sources="selectedConcern?.sources ?? []"
        :show-copied-status="copiedFeedbackKey === 'letter'"
        @download-pdf="downloadLetterPdf"
        @open-pdf="openLetterPdfInNewTab"
        @copy-letter="copyCurrentLetter"
        @write-another="startAnotherLetter"
        @back="goToPreviousStep"
      />

      <ShareCard
        :share-url="toolShareUrl"
        :show-copied-status="copiedFeedbackKey === 'link'"
        @copy-link="copyShareLink"
      />

      <AppFooter
        :language="selectedLanguage"
        :figures-as-of="letterContent.concerns.asOf"
      />
    </template>
  </main>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AppFooter from './components/AppFooter.vue';
import AppHeader from './components/AppHeader.vue';
import ConcernStep from './components/ConcernStep.vue';
import Icon from './components/Icon.vue';
import LetterStep from './components/LetterStep.vue';
import LocationStep from './components/LocationStep.vue';
import RepresentativeStep from './components/RepresentativeStep.vue';
import SenderStep from './components/SenderStep.vue';
import ShareCard from './components/ShareCard.vue';
import TopBar from './components/TopBar.vue';
import WizardStepper from './components/WizardStepper.vue';
import { useFlags } from './composables/useFlags.js';
import { LANGUAGE_FLAGS } from './config.js';
import { staticDataClient } from './lib/api.js';
import { detectCountry } from './lib/detect.js';
import { buildLetter } from './lib/letter.js';
import { copyText } from './lib/share.js';

const TOTAL_STEPS = 5;
const COPIED_BADGE_TIMEOUT_MS = 2000;

const { t, locale } = useI18n();
const { loadFlagIndex, countryFlagUrl, regionFlagUrl } = useFlags();

// Reference data loaded from static JSON files (no backend API at runtime).
const isLoading = ref(true);
const hasLoadError = ref(false);
const availableCountries = ref([]);
const letterContent = ref(null);
const availableRegions = ref([]);
const representatives = ref([]);

// Wizard state (held purely in memory; cleared when the browser tab closes).
const activeStep = ref(1);
const selectedCountryCode = ref('');
const selectedRegionCode = ref('');
const selectedConcernCode = ref('');
const representativeFilter = ref('');
const selectedRepresentativeId = ref('');
const senderDetails = ref({ name: '', email: '', phone: '' });
const wasLocationAutoDetected = ref(false);
const copiedFeedbackKey = ref('');

const selectedLanguage = computed({
  get: () => locale.value,
  set: (newLanguage) => {
    locale.value = newLanguage;
  },
});

watch(
  selectedLanguage,
  (languageCode) => {
    document.documentElement.lang = languageCode;
  },
  { immediate: true },
);

const selectedLanguageFlag = computed(() => countryFlagUrl(LANGUAGE_FLAGS[selectedLanguage.value]));
const selectedCountryFlag = computed(() => countryFlagUrl(selectedCountryCode.value));
const selectedRegionFlag = computed(() => regionFlagUrl(selectedCountryCode.value, selectedRegionCode.value));
const selectedConcernFlag = computed(() => countryFlagUrl(selectedConcernCode.value));

function getLocalizedCountryName(countryCode) {
  try {
    return new Intl.DisplayNames([selectedLanguage.value], { type: 'region' }).of(countryCode) ?? countryCode;
  } catch {
    return countryCode;
  }
}

const countryOptions = computed(() =>
  availableCountries.value
    .map((country) => ({
      code: country.code,
      name: getLocalizedCountryName(country.code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, selectedLanguage.value)),
);

const selectedRegionName = computed(
  () => availableRegions.value.find((region) => region.code === selectedRegionCode.value)?.name ?? '',
);

const availableConcerns = computed(() => letterContent.value?.concerns.concerns ?? []);
const selectedConcern = computed(
  () => availableConcerns.value.find((concern) => concern.code === selectedConcernCode.value) ?? null,
);

const countryDataRetrievedDate = computed(
  () => availableCountries.value.find((country) => country.code === selectedCountryCode.value)?.generatedAt?.slice(0, 10) ?? '',
);

onMounted(async () => {
  loadFlagIndex();
  try {
    const [countriesData, contentData] = await Promise.all([
      staticDataClient.getCountries(),
      staticDataClient.getContent(),
    ]);
    availableCountries.value = countriesData;
    letterContent.value = contentData;
    selectedConcernCode.value = contentData.concerns.concerns[0]?.code ?? '';

    const browserLanguages = navigator.languages ?? [navigator.language];
    const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const supportedCountryCodes = countriesData.map((country) => country.code);
    const suggestedCountry = detectCountry(browserLanguages, browserTimeZone, supportedCountryCodes);
    if (suggestedCountry) {
      selectedCountryCode.value = suggestedCountry;
      wasLocationAutoDetected.value = true;
    }
  } catch {
    hasLoadError.value = true;
  } finally {
    isLoading.value = false;
  }
});

watch(selectedCountryCode, async (countryCode) => {
  selectedRegionCode.value = '';
  availableRegions.value = [];
  representatives.value = [];
  selectedRepresentativeId.value = '';
  if (countryCode) {
    availableRegions.value = await staticDataClient.getRegions(countryCode);
  }
});

watch(selectedRegionCode, async (regionCode) => {
  representatives.value = [];
  selectedRepresentativeId.value = '';
  representativeFilter.value = '';
  if (regionCode) {
    representatives.value = await staticDataClient.getRepresentatives(selectedCountryCode.value, regionCode);
  }
});

const filteredRepresentatives = computed(() => {
  const query = representativeFilter.value.trim().toLowerCase();
  if (!query) {
    return representatives.value;
  }
  return representatives.value.filter((representative) =>
    [
      representative.name,
      representative.party,
      representative.district,
      representative.role,
      representative.body,
    ].some((fieldValue) => fieldValue?.toLowerCase().includes(query)),
  );
});

const representativeGroups = computed(() =>
  [
    {
      key: 'executive',
      items: filteredRepresentatives.value.filter((rep) => rep.category === 'executive'),
    },
    {
      key: 'national',
      items: filteredRepresentatives.value.filter((rep) => rep.category !== 'executive' && rep.level === 'national'),
    },
    {
      key: 'regional',
      items: filteredRepresentatives.value.filter((rep) => rep.category !== 'executive' && rep.level === 'regional'),
    },
  ].filter((group) => group.items.length > 0),
);

const selectedRepresentative = computed(
  () => representatives.value.find((rep) => rep.id === selectedRepresentativeId.value) ?? null,
);

const isLetterReady = computed(
  () => Boolean(senderDetails.value.name.trim() && selectedRepresentative.value && selectedConcern.value),
);

const stepTitles = computed(() => [
  t('step1'),
  t('step2'),
  t('step3'),
  t('step4'),
  t('step5'),
]);

const maxReachableStep = computed(() => {
  if (!selectedCountryCode.value || !selectedRegionCode.value) return 1;
  if (!selectedConcernCode.value) return 2;
  if (!selectedRepresentative.value) return 3;
  if (!senderDetails.value.name.trim()) return 4;
  return TOTAL_STEPS;
});

const canAdvanceFromCurrentStep = computed(() => {
  if (activeStep.value === 1) return Boolean(selectedCountryCode.value && selectedRegionCode.value);
  if (activeStep.value === 2) return Boolean(selectedConcernCode.value);
  if (activeStep.value === 3) return Boolean(selectedRepresentative.value);
  if (activeStep.value === 4) return Boolean(senderDetails.value.name.trim());
  return false;
});

function goToStep(stepNumber) {
  if (stepNumber >= 1 && stepNumber <= maxReachableStep.value) {
    activeStep.value = stepNumber;
  }
}

function goToNextStep() {
  if (canAdvanceFromCurrentStep.value && activeStep.value < TOTAL_STEPS) {
    activeStep.value += 1;
  }
}

function goToPreviousStep() {
  if (activeStep.value > 1) {
    activeStep.value -= 1;
  }
}

function startAnotherLetter() {
  selectedRepresentativeId.value = '';
  representativeFilter.value = '';
  activeStep.value = 3;
  window.scrollTo?.({ top: 0, behavior: 'smooth' });
}

// Placeholder recipient used only when previewing a draft before step 5 is complete.
const placeholderRepresentative = computed(() => ({
  id: '_placeholder',
  name: t('phRecipient'),
  familyName: t('phRecipient'),
  gender: 'N',
}));

function composeLetter(representative, senderInfo) {
  return buildLetter({
    templates: letterContent.value.templates,
    concern: selectedConcern.value,
    lang: selectedLanguage.value,
    rep: representative,
    sender: senderInfo,
    regionName: selectedRegionName.value || t('phRegion'),
    countryName: selectedCountryCode.value
      ? getLocalizedCountryName(selectedCountryCode.value)
      : t('phCountry'),
  });
}

const completedLetter = computed(() =>
  isLetterReady.value ? composeLetter(selectedRepresentative.value, senderDetails.value) : null,
);

const letterPreview = computed(() => {
  if (!letterContent.value || !selectedConcern.value) {
    return null;
  }
  if (completedLetter.value) {
    return completedLetter.value;
  }
  const previewSender = {
    ...senderDetails.value,
    name: senderDetails.value.name.trim() || t('phName'),
  };
  return composeLetter(selectedRepresentative.value ?? placeholderRepresentative.value, previewSender);
});

const formattedToday = computed(() =>
  new Date().toLocaleDateString(selectedLanguage.value, { dateStyle: 'long' }),
);

const toolShareUrl = computed(() => `${location.origin}/`);

async function generatePdfDocument() {
  // Loaded dynamically so jsPDF does not slow down the initial page paint.
  const { buildPdf } = await import('./lib/pdf.js');
  const pageSize = ['US', 'CA'].includes(selectedCountryCode.value) ? 'letter' : 'a4';
  return buildPdf(
    [{ rep: selectedRepresentative.value, letter: completedLetter.value }],
    {
      lang: selectedLanguage.value,
      dateText: formattedToday.value,
      pageSize,
    },
  );
}

async function downloadLetterPdf() {
  if (!isLetterReady.value) return;
  const pdfDocument = await generatePdfDocument();
  pdfDocument.save('letter.pdf');
}

async function openLetterPdfInNewTab() {
  if (!isLetterReady.value) return;
  const pdfDocument = await generatePdfDocument();
  window.open(pdfDocument.output('bloburl'), '_blank', 'noopener');
}

async function copyCurrentLetter() {
  if (completedLetter.value && (await copyText(completedLetter.value.text))) {
    showCopiedFeedback('letter');
  }
}

async function copyShareLink() {
  if (await copyText(toolShareUrl.value)) {
    showCopiedFeedback('link');
  }
}

function showCopiedFeedback(key) {
  copiedFeedbackKey.value = key;
  setTimeout(() => {
    if (copiedFeedbackKey.value === key) {
      copiedFeedbackKey.value = '';
    }
  }, COPIED_BADGE_TIMEOUT_MS);
}
</script>
