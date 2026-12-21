<template>
  <section class="card wizard-card">
    <h2><Icon name="users" />3. {{ t('step3') }}</h2>
    <p class="note">{{ t('chooseOne') }}</p>
    <label for="filter" class="sr">{{ t('filter') }}</label>
    <input
      id="filter"
      type="text"
      :value="filterQuery"
      :placeholder="t('filter')"
      autocomplete="off"
      @input="emit('update:filterQuery', $event.target.value)"
    />

    <div class="replist" role="radiogroup" :aria-label="t('step3')">
      <p v-if="!representativeGroups.length" class="note pad">{{ t('noReps') }}</p>
      <template v-for="group in representativeGroups" :key="group.key">
        <h3>
          <Icon :name="GROUP_ICONS[group.key]" />{{ t(group.key) }} ({{ group.items.length }})
        </h3>
        <div class="rep-grid">
          <label v-for="representative in group.items" :key="representative.id" class="rep">
            <input
              type="radio"
              name="rep"
              :value="representative.id"
              :checked="representative.id === selectedRepresentativeId"
              @change="emit('update:selectedRepresentativeId', representative.id)"
            />
            <span class="rep-info">
              <span class="rep-head">
                <span>{{ representative.name }}</span>
              </span>
              <span class="sub">{{ formatRepresentativeSubtitle(representative) }}</span>
            </span>
          </label>
        </div>
      </template>
    </div>

    <p class="note">
      <Icon name="info" />{{ t('dataNote', { date: retrievedDate }) }}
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
import Icon from './Icon.vue';

const GROUP_ICONS = {
  executive: 'landmark',
  national: 'flag',
  regional: 'pin',
};

defineProps({
  filterQuery: {
    type: String,
    required: true,
  },
  representativeGroups: {
    type: Array,
    required: true,
  },
  selectedRepresentativeId: {
    type: String,
    required: true,
  },
  retrievedDate: {
    type: String,
    default: '',
  },
  canAdvance: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:filterQuery', 'update:selectedRepresentativeId', 'back', 'next']);
const { t } = useI18n();

function formatRepresentativeSubtitle(representative) {
  return [representative.role, representative.district, representative.party]
    .filter(Boolean)
    .join(' · ');
}
</script>

