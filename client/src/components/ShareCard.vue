<template>
  <section class="card">
    <h2><Icon name="share" />{{ t('shareTitle') }}</h2>
    <div class="share">
      <button v-if="canUseNativeShare" type="button" @click="handleNativeShare">
        <Icon name="share" />{{ t('shareNative') }}
      </button>
      <a
        v-for="target in shareLinks"
        :key="target.id"
        class="btn secondary"
        :href="target.href"
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon :name="target.id === 'email' ? 'mail' : target.id" />{{ target.label }}
      </a>
      <button type="button" class="secondary" @click="emit('copy-link')">
        <Icon name="link" />{{ t('copyLink') }}
      </button>
      <span v-if="showCopiedStatus" class="ok" role="status">
        <Icon name="check" />{{ t('copied') }}
      </span>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { nativeShare, shareTargets } from '../lib/share.js';
import Icon from './Icon.vue';

const props = defineProps({
  shareUrl: {
    type: String,
    required: true,
  },
  showCopiedStatus: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['copy-link']);
const { t } = useI18n();

const canUseNativeShare = typeof navigator !== 'undefined' && Boolean(navigator.share);
const shareLinks = computed(() => shareTargets(props.shareUrl, t('shareText')));

function handleNativeShare() {
  nativeShare(props.shareUrl, t('title'), t('shareText'));
}
</script>

