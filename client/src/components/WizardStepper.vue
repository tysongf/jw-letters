<template>
  <nav class="stepper" :aria-label="t('stepOf', { current: activeStep, total: stepTitles.length })">
    <p class="step-status">{{ t('stepOf', { current: activeStep, total: stepTitles.length }) }}</p>
    <ol class="stepper-list">
      <li v-for="(stepLabel, index) in stepTitles" :key="stepLabel">
        <button
          type="button"
          class="step-btn"
          :class="{
            active: activeStep === index + 1,
            done: index + 1 < activeStep,
          }"
          :aria-current="activeStep === index + 1 ? 'step' : undefined"
          :disabled="index + 1 > maxReachableStep"
          @click="emit('select-step', index + 1)"
        >
          <span class="step-num">{{ index + 1 }}</span>
          <span class="step-label">{{ stepLabel }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  activeStep: {
    type: Number,
    required: true,
  },
  maxReachableStep: {
    type: Number,
    required: true,
  },
  stepTitles: {
    type: Array,
    required: true,
  },
});

const emit = defineEmits(['select-step']);
const { t } = useI18n();
</script>

