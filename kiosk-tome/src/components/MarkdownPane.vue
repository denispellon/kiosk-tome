<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { isPhoneDevice } from '../composables/useDeviceOrientation'
import { convertMermaidToSvgImages } from '../utils/mermaid'
import { useTranslation } from '../utils/traduction'

const { state, renderedHtml } = useDocumentState()
const { t } = useTranslation()
const textarea = ref(null)
const previewRef = ref(null)
const showPreview = ref(!isPhoneDevice())

let previewTimer = null
let renderToken = 0

async function refreshPreview() {
  if (!showPreview.value) return
  const token = ++renderToken
  const html = await convertMermaidToSvgImages(renderedHtml.value)
  if (token === renderToken && previewRef.value) {
    previewRef.value.innerHTML = html
  }
}

function schedulePreview() {
  if (!showPreview.value) return
  clearTimeout(previewTimer)
  previewTimer = setTimeout(refreshPreview, 250)
}

// ---- Synchro de scroll source <-> aperçu (proportionnelle, avec verrou) ----

let scrollLock = null

function syncScroll(fromEl, toEl) {
  if (!fromEl || !toEl || scrollLock) return
  const fromMax = fromEl.scrollHeight - fromEl.clientHeight
  const toMax = toEl.scrollHeight - toEl.clientHeight
  if (fromMax <= 0 || toMax <= 0) return
  scrollLock = fromEl
  toEl.scrollTop = (fromEl.scrollTop / fromMax) * toMax
  setTimeout(() => {
    if (scrollLock === fromEl) scrollLock = null
  }, 80)
}

function onSourceScroll() {
  syncScroll(textarea.value, previewRef.value)
}

function onPreviewScroll() {
  syncScroll(previewRef.value, textarea.value)
}

onMounted(() => {
  if (showPreview.value) refreshPreview()
})

onBeforeUnmount(() => {
  clearTimeout(previewTimer)
})

watch(renderedHtml, schedulePreview)
</script>

<template>
  <section class="md-split">
    <div class="md-document-area">
      <div class="pane-card md-source-card">
        <textarea
          ref="textarea"
          v-model="state.markdown"
          class="md-editor"
          spellcheck="false"
          :placeholder="t('markdown.sourcePlaceholder')"
          @scroll="onSourceScroll"
        />
      </div>

      <div v-if="showPreview" class="pane-card md-preview-card">
        <div
          ref="previewRef"
          class="raw-doc doc-body"
          @scroll="onPreviewScroll"
        />
      </div>
    </div>
  </section>
</template>
