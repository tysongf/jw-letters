<template>
  <div class="selwrap" :class="{ withflag: flag || fallbackIcon }">
    <img v-if="flag" class="flag" :src="flag" alt="" width="28" height="21" decoding="async" />
    <Icon v-else-if="fallbackIcon" class="flag-fallback" :name="fallbackIcon" />
    <slot />
  </div>
</template>

<script setup>
import Icon from './Icon.vue';

// Wraps a native <select> and displays a decorative flag for the selected option.
// The text label inside the <select> always carries the meaning, so the image has empty alt text.
defineProps({
  flag: {
    type: String,
    default: '',
  },
  fallbackIcon: {
    type: String,
    default: '',
  },
});
</script>
