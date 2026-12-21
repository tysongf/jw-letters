<template>
  <section class="card wizard-card">
    <h2><Icon name="user" />4. {{ t('step4') }}</h2>
    <div class="row">
      <div>
        <label for="name">{{ t('name') }} <small>({{ t('required') }})</small></label>
        <input
          id="name"
          type="text"
          :value="sender.name"
          autocomplete="name"
          required
          @input="updateField('name', $event.target.value)"
        />
      </div>
      <div>
        <label for="email">{{ t('email') }} <small>({{ t('optional') }})</small></label>
        <input
          id="email"
          type="email"
          :value="sender.email"
          autocomplete="email"
          @input="updateField('email', $event.target.value)"
        />
      </div>
      <div>
        <label for="phone">{{ t('phone') }} <small>({{ t('optional') }})</small></label>
        <input
          id="phone"
          type="tel"
          :value="sender.phone"
          autocomplete="tel"
          @input="updateField('phone', $event.target.value)"
        />
      </div>
    </div>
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
import Icon from './Icon.vue';

const props = defineProps({
  sender: {
    type: Object,
    required: true,
  },
  canAdvance: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:sender', 'back', 'next']);
const { t } = useI18n();

function updateField(fieldName, value) {
  emit('update:sender', {
    ...props.sender,
    [fieldName]: value,
  });
}
</script>

