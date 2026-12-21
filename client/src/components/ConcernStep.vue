<template>
  <section class="card wizard-card">
    <h2><Icon name="doc" />2. {{ t('step2') }}</h2>
    <label for="concern">{{ t('concern') }}</label>
    <FlagSelect :flag="concernFlag" :fallback-icon="concernFlag ? '' : 'pin'">
      <select id="concern" :value="concernCode" @change="emit('update:concernCode', $event.target.value)">
        <option v-for="item in concerns" :key="item.code" :value="item.code">
          {{ item.name[language] }}
        </option>
      </select>
    </FlagSelect>
    <p class="note">
      <Icon name="info" />{{ t('asOf', { date: figuresAsOf }) }}
    </p>
    <div class="wizard-nav">
      <button type="button" class="secondary" @click="emit('back')">
        <Icon name="arrowLeft" />{{ t('back') }}
      </button>
      <button type="button" :disabled="!canAdvance" @click="emit('next')">
        {{ t('next') }}<Icon name="arrowRight" class="icon-end" />
      </button>
    </div>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import FlagSelect from './FlagSelect.vue';
import Icon from './Icon.vue';

defineProps({
  concernCode: {
    type: String,
    required: true,
  },
  concerns: {
    type: Array,
    required: true,
  },
  language: {
    type: String,
    required: true,
  },
  concernFlag: {
    type: String,
    default: '',
  },
  figuresAsOf: {
    type: String,
    default: '',
  },
  canAdvance: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:concernCode', 'back', 'next']);
const { t } = useI18n();
</script>

