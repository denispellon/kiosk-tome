<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useDocumentState } from './composables/useDocumentState'
import { buildDocCss } from './utils/pagedRender'
import { useTranslation } from './utils/traduction'
import AppToolbar from './components/AppToolbar.vue'
import MarkdownPane from './components/MarkdownPane.vue'
import OfficePane from './components/OfficePane.vue'
import PreviewPane from './components/PreviewPane.vue'
import DownloadModal from './components/DownloadModal.vue'
import ImportModal from './components/ImportModal.vue'
import OrientationPrompt from './components/OrientationPrompt.vue'
import { useDeviceOrientation } from './composables/useDeviceOrientation'

const { state, undo, redo } = useDocumentState()
const { t, language } = useTranslation()
const isReading = computed(() => state.activeTab === 'reading')
const isMarkdown = computed(() => state.activeTab === 'markdown')
const portraitMode = computed(() => isReading.value || isMarkdown.value)
const readingReturnTab = ref('office')
const {
  showPrompt: orientationPrompt,
  promptMode: orientationPromptMode,
  lockError: orientationLockError,
  requestOrientation,
  dismissPrompt: dismissOrientationPrompt,
} = useDeviceOrientation(portraitMode)

watch(
  () => state.activeTab,
  (tab) => {
    if (tab !== 'reading') readingReturnTab.value = tab
  },
  { immediate: true }
)

function exitReading() {
  state.activeTab = readingReturnTab.value || 'office'
}

// Fonction Gui conservée pour une utilisation ultérieure : ne pas supprimer.
// Elle bascule le zoom entre 100 % et 190 % sans modifier les rubans.
function toggleGuiMode() {
  state.zoom = state.zoom === 190 ? 100 : 190
}

// Styles typographiques du document partagés par la feuille Office,
// l'aperçu Markdown et l'aperçu paginé.
watchEffect(() => {
  let el = document.getElementById('doc-dynamic-styles')
  if (!el) {
    el = document.createElement('style')
    el.id = 'doc-dynamic-styles'
    document.head.appendChild(el)
  }
  el.textContent = buildDocCss(state.styles, { pageRules: false })
})

const downloadOpen = ref(false)
const importOpen = ref(false)
const printBarCollapsed = ref(false)
const mainBarCollapsed = ref(false)

function togglePrintBar() {
  printBarCollapsed.value = !printBarCollapsed.value
}

function toggleMainBar() {
  mainBarCollapsed.value = !mainBarCollapsed.value
}

function openImport() {
  importOpen.value = true
}

function openDownload() {
  if (!state.isExporting) downloadOpen.value = true
}

function onKeydown(e) {
  const key = e.key.toLowerCase()
  if (key === 'escape' && isReading.value) {
    e.preventDefault()
    exitReading()
    return
  }
  const modifier = e.ctrlKey || e.metaKey
  const target = e.target
  const isNativeField = target instanceof HTMLInputElement ||
    (target instanceof HTMLTextAreaElement && !target.classList.contains('md-editor'))
  if (isReading.value && modifier && !isNativeField && (key === 'z' || key === 'y')) {
    e.preventDefault()
    return
  }
  if (modifier && !isNativeField && key === 'z') {
    e.preventDefault()
    if (e.shiftKey) redo()
    else undo()
    return
  }
  if (modifier && !isNativeField && key === 'y') {
    e.preventDefault()
    redo()
    return
  }
  if (modifier && key === 'p') {
    e.preventDefault()
    openDownload()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

function zoomIn() {
  state.zoom = Math.min(200, state.zoom + 10)
}
function zoomOut() {
  state.zoom = Math.max(40, state.zoom - 10)
}
function zoomReset() {
  state.zoom = 100
}
</script>

<template>
  <div class="app-shell" :class="{ 'reading-mode': isReading }" :lang="language" :aria-busy="state.isExporting">
    <AppToolbar
      v-if="!isReading"
      :zoom="state.zoom"
      @import="openImport"
      @download="openDownload"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @zoom-reset="zoomReset"
      @gui-toggle="toggleGuiMode"
    />
    <button
      v-else
      class="reading-exit"
      type="button"
      :title="t('app.exitReadingTitle')"
      :aria-label="t('app.exitReadingTitle')"
      @click="exitReading"
    >
      {{ t('app.exitReading') }}
    </button>

    <div v-if="state.isExporting" class="export-loading" role="status" aria-live="polite">
      <span class="export-loading-label">{{ t('app.generatingFile') }}</span>
      <div
        class="export-progress"
        role="progressbar"
        :aria-label="t('app.generatingFileLabel')"
        :aria-valuetext="t('app.inProgress')"
      >
        <span class="export-progress-bar" />
      </div>
    </div>

    <main class="workspace">
      <MarkdownPane v-if="state.activeTab === 'markdown'" />
      <OfficePane
        v-else-if="state.activeTab === 'office'"
        :print-collapsed="printBarCollapsed"
        :main-collapsed="mainBarCollapsed"
        @toggle-print="togglePrintBar"
        @toggle-main="toggleMainBar"
      />
      <PreviewPane v-else />
    </main>
    <OrientationPrompt
      v-if="orientationPrompt"
      :mode="orientationPromptMode"
      :lock-error="orientationLockError"
      @request="requestOrientation"
      @dismiss="dismissOrientationPrompt"
    />
    <ImportModal v-if="importOpen" @close="importOpen = false" />
    <DownloadModal v-if="downloadOpen" @close="downloadOpen = false" />
  </div>
</template>
