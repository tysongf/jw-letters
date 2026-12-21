<template>
  <header>
    <div class="brand-head">
      <img class="brand-icon" :src="`${baseUrl}icon-192.png`" alt="" width="60" height="60" />
      <div>
        <h1>{{ t('title') }}</h1>
        <p class="tagline">{{ t('tagline') }}</p>
      </div>
    </div>
    <p class="privacy">
      <Icon name="lock" /><span>{{ t('privacy') }}</span>
    </p>
  </header>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import Icon from './Icon.vue';

const { t } = useI18n();
const baseUrl = import.meta.env.BASE_URL;
</script>

