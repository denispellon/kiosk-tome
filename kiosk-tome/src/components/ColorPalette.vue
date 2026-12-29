<script setup>
import { computed } from 'vue'
import { useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

const { t } = useTranslation()
const props = defineProps({
  label: { type: String, required: true },
  value: { type: String, default: '' },
  colors: { type: Array, default: () => [] },
  defaultLabel: { type: String, default: '' },
  customFallback: { type: String, default: '#000000' },
  showLabels: { type: Boolean, default: false },
})
const emit = defineEmits(['select'])

const palette = computed(() => {
  const colors = props.colors.filter((color) => color.value)
  if (props.value && !colors.some((color) => color.value.toLowerCase() === props.value.toLowerCase())) {
    return [{ value: props.value, label: props.value }, ...colors]
  }
  return colors
})

const customValue = computed(() => {
  if (/^#[0-9a-f]{6}$/i.test(props.value || '')) return props.value
  const match = String(props.value || '').match(/^rgba?\(\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})/i)
  if (!match) return props.customFallback
  return `#${match.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
})

function isActive(color) {
  return String(props.value || '').toLowerCase() === String(color || '').toLowerCase()
}
</script>

<template>
  <div class="color-palette-field">
    <span class="color-palette-label">{{ label }}</span>
    <div class="color-palette" :class="{ 'with-labels': showLabels }" role="group" :aria-label="label">
      <button
        class="color-palette-default"
        :class="{ 'is-active': !value }"
        type="button"
        :aria-pressed="!value"
        @click="emit('select', '')"
      >{{ defaultLabel || t('common.default') }}</button>
      <span v-for="color in palette" :key="color.value" class="color-palette-choice">
        <button
          class="color-palette-swatch"
          :class="{ 'is-active': isActive(color.value) }"
          type="button"
          :title="color.label"
          :aria-label="color.label"
          :aria-pressed="isActive(color.value)"
          @click="emit('select', color.value)"
        ><span class="color-palette-swatch-color" :style="{ backgroundColor: color.value }" /></button>
        <span v-if="showLabels" class="color-palette-choice-label">{{ color.label }}</span>
      </span>
      <label class="color-palette-custom" :title="t('color.custom')">
        <input
          type="color"
          :value="customValue"
          :aria-label="t('color.customLabel', { label })"
          @input="emit('select', $event.target.value)"
        />
        <MaterialIcon name="colorize" />
      </label>
    </div>
  </div>
</template>
