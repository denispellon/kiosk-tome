<script setup>
import { computed } from 'vue'
import { useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

const props = defineProps({
  mode: { type: String, required: true },
  lockError: { type: Boolean, default: false },
})
const emit = defineEmits(['request', 'dismiss'])
const { t, language } = useTranslation()
const landscape = computed(() => props.mode === 'landscape')
</script>

<template>
  <div
    class="orientation-prompt"
    :class="{ 'orientation-prompt--reading': !landscape }"
    :lang="language"
  >
    <section
      class="orientation-prompt-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orientation-title"
    >
      <MaterialIcon name="screen_rotation" />
      <div class="orientation-prompt-copy">
        <h2 id="orientation-title">
          {{ landscape ? t('orientation.landscapeTitle') : t('orientation.portraitTitle') }}
        </h2>
        <p>
          {{ landscape ? t('orientation.landscapeDescription') : t('orientation.portraitDescription') }}
        </p>
        <p v-if="lockError" class="orientation-prompt-error" role="alert">
          {{ t('orientation.lockUnavailable') }}
        </p>
      </div>
      <div class="orientation-prompt-actions">
        <button class="btn btn-primary" type="button" @click="emit('request')">
          {{ landscape ? t('orientation.landscapeAction') : t('orientation.portraitAction') }}
        </button>
        <button class="btn" type="button" @click="emit('dismiss')">
          {{ t('orientation.continue') }}
        </button>
      </div>
    </section>
  </div>
</template>
