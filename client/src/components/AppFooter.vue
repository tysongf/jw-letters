<template>
  <footer class="card about">
    <h2><Icon name="info" />{{ t('aboutTitle') }}</h2>
    <p>{{ t('aboutIndependent') }}</p>
    <p>{{ t('aboutPrivacy') }}</p>
    <p>{{ t('aboutFacts', { date: figuresAsOf }) }}</p>
    <nav class="footnav" :aria-label="t('sitePages')">
      <a :href="buildPageHref('privacy.html')">{{ t('privacyPolicy') }}</a>
      <a :href="buildPageHref('terms.html')">{{ t('termsOfUse') }}</a>
      <a :href="buildPageHref('support.html')">{{ t('supportFaq') }}</a>
      <a :href="buildPageHref('sources.html')">{{ t('sourcesAttributions') }}</a>
      <a :href="`${baseUrl}flags/ATTRIBUTION.md`" target="_blank" rel="noopener noreferrer">
        {{ t('flagCredits') }}
      </a>
    </nav>
  </footer>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import Icon from './Icon.vue';

const props = defineProps({
  language: {
    type: String,
    required: true,
  },
  figuresAsOf: {
    type: String,
    required: true,
  },
});

const { t } = useI18n();
const baseUrl = import.meta.env.BASE_URL;

function buildPageHref(fileName) {
  const languageQuery = props.language === 'en' ? '' : `?lang=${props.language}`;
  return `${baseUrl}${fileName}${languageQuery}`;
}
</script>

