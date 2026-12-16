<script setup>
import Icon from './Icon.vue';
// Wraps a native <select> and shows a flat flag for the current choice beside it.
// The flag is decorative (the choice is always written out in the select), so it is hidden from assistive tech.
// `flag` is a URL or '', `fallbackIcon` is shown instead when a place has no flag (e.g. disputed territories).
defineProps({ flag: { type: String, default: '' }, fallbackIcon: { type: String, default: '' } });
</script>

<template>
  <div class="selwrap" :class="{ withflag: flag || fallbackIcon }">
    <img v-if="flag" class="flag" :src="flag" alt="" width="28" height="21" decoding="async" />
    <Icon v-else-if="fallbackIcon" class="flag-fallback" :name="fallbackIcon" />
    <slot />
  </div>
</template>
