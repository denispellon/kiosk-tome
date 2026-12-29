<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { useTranslation } from '../utils/traduction'
import { calculateOfficePagination } from '../utils/officePagination'

const props = defineProps({
  editor: { type: Object, default: null },
  container: { type: Object, default: null },
})
const emit = defineEmits(['update', 'error'])
const { t, language } = useTranslation()
const { state } = useDocumentState()

let timer = null
let frame = null
let observer = null
let observedDom = null
let disposed = false

function calculate() {
  frame = null
  if (disposed) return
  const editorElement = props.editor?.view?.dom
  if (!editorElement || !props.container) return
  try {
    emit('update', calculateOfficePagination({
      editorElement,
      containerElement: props.container,
      styles: state.styles,
      zoom: state.zoom,
    }))
  } catch (error) {
    emit('error', error?.message || t('pagination.unavailable'))
  }
}

function schedule(delay = 80) {
  if (disposed) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(calculate)
  }, delay)
}

function observeEditor() {
  const dom = props.editor?.view?.dom || null
  if (dom === observedDom) return
  observer?.disconnect()
  observedDom = dom
  if (dom && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => schedule())
    observer.observe(dom)
  }
  schedule(0)
}

function onResize() {
  schedule()
}

watch(() => props.editor?.state.doc, () => schedule())
watch(() => props.editor?.view?.dom, observeEditor)
watch(() => props.container, () => schedule())
watch(() => state.styles, () => schedule(), { deep: true })
watch(() => state.zoom, () => schedule())
watch(language, () => schedule())

onMounted(() => {
  observeEditor()
  window.addEventListener('resize', onResize)
  schedule(0)
})

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(timer)
  if (frame) cancelAnimationFrame(frame)
  observer?.disconnect()
  window.removeEventListener('resize', onResize)
})

defineExpose({ refresh: () => schedule(0) })
</script>

<template>
  <div class="pagination-calculator" aria-hidden="true" />
</template>
