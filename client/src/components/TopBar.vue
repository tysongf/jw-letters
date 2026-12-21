<template>
  <div class="topbar">
    <a class="btn secondary" :href="REPO_URL" target="_blank" rel="noopener noreferrer">
      <Icon name="code" />{{ t('repoCta') }}
    </a>
    <div class="langbar">
      <label for="lang">
        <Icon name="globe" />{{ t('language') }}
      </label>
      <FlagSelect :flag="languageFlag">
        <select id="lang" :value="language" @change="emit('update:language', $event.target.value)">
          <option v-for="code in LANGS" :key="code" :value="code">
            {{ LANGUAGE_NAMES[code] }}
          </option>
        </select>
      </FlagSelect>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { LANGUAGE_NAMES, REPO_URL } from '../config.js';
import { LANGS } from '../lib/letter.js';
import FlagSelect from './FlagSelect.vue';
import Icon from './Icon.vue';

defineProps({
  language: {
    type: String,
    required: true,
  },
  languageFlag: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['update:language']);
const { t } = useI18n();
</script>

