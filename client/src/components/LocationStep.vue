<template>
  <section class="card wizard-card">
    <h2><Icon name="pin" />1. {{ t('step1') }}</h2>
    <div class="row">
      <div>
        <label for="country">{{ t('country') }}</label>
        <FlagSelect :flag="countryFlag">
          <select id="country" :value="countryCode" @change="emit('update:countryCode', $event.target.value)">
            <option value="" disabled>{{ t('choose') }}</option>
            <option v-for="option in countryOptions" :key="option.code" :value="option.code">
              {{ option.name }}
            </option>
          </select>
        </FlagSelect>
      </div>
      <div>
        <label for="region">{{ t('region') }}</label>
        <FlagSelect :flag="regionFlag">
          <select
            id="region"
            :value="regionCode"
            :disabled="!regions.length"
            @change="emit('update:regionCode', $event.target.value)"
          >
            <option value="" disabled>{{ t('choose') }}</option>
            <option v-for="region in regions" :key="region.code" :value="region.code">
              {{ region.name }}
            </option>
          </select>
        </FlagSelect>
      </div>
    </div>
    <p v-if="wasLocationAutoDetected" class="note">
      <Icon name="info" />{{ t('detected') }}
    </p>
    <div class="wizard-nav">
      <span></span>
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
  countryCode: {
    type: String,
    required: true,
  },
  regionCode: {
    type: String,
    required: true,
  },
  countryOptions: {
    type: Array,
    required: true,
  },
  regions: {
    type: Array,
    required: true,
  },
  countryFlag: {
    type: String,
    default: '',
  },
  regionFlag: {
    type: String,
    default: '',
  },
  wasLocationAutoDetected: {
    type: Boolean,
    default: false,
  },
  canAdvance: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:countryCode', 'update:regionCode', 'next']);
const { t } = useI18n();
</script>

