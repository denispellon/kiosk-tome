<script setup>
defineProps({
  name: { type: String, required: true },
})
</script>

<template>
  <span class="material-symbols-rounded material-icon" aria-hidden="true">{{ name }}</span>
</template>
