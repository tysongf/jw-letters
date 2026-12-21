<template>
  <section class="card wizard-card">
    <h2><Icon name="mail" />5. {{ t('step5') }}</h2>
    <p v-if="!isReady" class="note">
      <Icon name="info" />{{ t('needName') }}
    </p>
    <p v-else class="note">{{ t('previewFor', { name: representative.name }) }}</p>

    <article v-if="letterPreview" class="preview letter-sheet" :class="{ draft: !isReady }">
      <div class="letter-top">
        <div class="letter-sender">
          <div
            v-for="(line, index) in letterPreview.signature"
            :key="index"
            :class="{ 'sig-name': index === 0 }"
          >
            {{ line }}
          </div>
        </div>
        <div class="letter-date">{{ formattedDate }}</div>
      </div>

      <div v-if="representative" class="letter-recipient">
        <div class="rec-name">{{ representative.name }}</div>
        <div>
          {{ representative.role }}<template v-if="representative.body">, {{ representative.body }}</template>
        </div>
        <div v-if="representative.postalAddress" class="rec-addr">{{ representative.postalAddress }}</div>
      </div>

      <p class="letter-subject">{{ letterPreview.subject }}</p>
      <p class="letter-greeting">{{ letterPreview.greeting }}</p>
      <div class="letter-body">
        <p v-for="(paragraph, index) in letterPreview.paragraphs" :key="index">
          {{ paragraph }}
        </p>
      </div>
      <div class="letter-signoff">
        <p>{{ letterPreview.closing }}</p>
        <div class="letter-sig">
          <div
            v-for="(line, index) in letterPreview.signature"
            :key="index"
            :class="{ 'sig-name': index === 0 }"
          >
            {{ line }}
          </div>
        </div>
      </div>
    </article>

    <template v-if="isReady">
      <div class="actions">
        <button type="button" @click="emit('download-pdf')">
          <Icon name="download" />{{ t('pdf') }}
        </button>
        <button type="button" class="secondary" @click="emit('open-pdf')">
          <Icon name="external" />{{ t('pdfOpen') }}
        </button>
        <button type="button" class="secondary" @click="emit('copy-letter')">
          <Icon name="copy" />{{ t('copy') }}
        </button>
        <button type="button" class="secondary" @click="emit('write-another')">
          <Icon name="plus" />{{ t('writeAnother') }}
        </button>
        <span v-if="showCopiedStatus" class="ok" role="status">
          <Icon name="check" />{{ t('copied') }}
        </span>
      </div>

      <h3 class="spaced">{{ t('sendSingle') }}</h3>
      <ul class="send">
        <li>
          <span>
            {{ representative.name }}<span class="note"> · {{ representative.role }}</span>
          </span>
          <span class="actions tight">
            <a v-if="representative.email" class="btn" :href="mailtoHref">
              <Icon name="mail" />{{ t('emailThem') }}
            </a>
            <template v-else-if="representative.contactUrl || representative.website">
              <button type="button" class="secondary" @click="emit('copy-letter')">
                <Icon name="copy" />{{ t('copy') }}
              </button>
              <a
                class="btn"
                :href="representative.contactUrl || representative.website"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="external" />{{ representative.contactUrl ? t('contactForm') : t('website') }}
              </a>
            </template>
            <span v-else class="note">
              <Icon name="warn" />{{ t('noContact') }}
            </span>
          </span>
        </li>
      </ul>
      <p v-if="!representative.email && (representative.contactUrl || representative.website)" class="note">
        <Icon name="info" />{{ t('contactFormHint') }}
      </p>

      <details class="sources">
        <summary><Icon name="book" />{{ t('sources') }}</summary>
        <ul>
          <li v-for="source in sources" :key="source.url">
            <a :href="source.url" target="_blank" rel="noopener noreferrer">
              {{ source.label }}
            </a>
          </li>
        </ul>
      </details>
    </template>

    <div class="wizard-nav">
      <button type="button" class="secondary" @click="emit('back')">
        <Icon name="arrowLeft" />{{ t('back') }}
      </button>
      <span></span>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mailtoUrl } from '../lib/letter.js';
import Icon from './Icon.vue';

const props = defineProps({
  isReady: {
    type: Boolean,
    default: false,
  },
  representative: {
    type: Object,
    default: null,
  },
  letterPreview: {
    type: Object,
    default: null,
  },
  completedLetter: {
    type: Object,
    default: null,
  },
  formattedDate: {
    type: String,
    required: true,
  },
  sources: {
    type: Array,
    default: () => [],
  },
  showCopiedStatus: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['download-pdf', 'open-pdf', 'copy-letter', 'write-another', 'back']);
const { t } = useI18n();

const mailtoHref = computed(() => {
  if (!props.representative?.email || !props.completedLetter) {
    return '';
  }
  return mailtoUrl(
    props.representative.email,
    props.completedLetter.subject,
    props.completedLetter.text,
  );
});
</script>

