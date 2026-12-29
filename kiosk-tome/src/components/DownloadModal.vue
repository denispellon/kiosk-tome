<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { convertMermaidToSvgImages } from '../utils/mermaid'
import { createPdfBlob } from '../utils/pdfExport'
import { downloadBlob } from '../utils/download'
import { useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

const { t, language } = useTranslation()
const emit = defineEmits(['close'])
const { state, renderedHtml } = useDocumentState()
const baseFilename = ref(t('download.defaultFilename'))
const format = ref('pdf')
const downloadSource = ref(false)
const busy = ref(false)
const busyLabel = ref('')
const error = ref('')
const success = ref('')
const previewKind = ref('')
const previewHtml = ref('')
const previewUrl = ref('')
let previewToken = 0

const safeBaseFilename = computed(() => baseFilename.value
  .trim()
  .replace(/\.(md|markdown|pdf|odt)$/i, '')
  .replace(/[\\/:*?"<>|]/g, '-') || t('download.defaultFilename'))
const filename = computed(() => `${safeBaseFilename.value}.${format.value}`)
const sourceFilename = computed(() => `${safeBaseFilename.value}.md`)
const actionFormat = computed(() => format.value === 'pdf' ? 'PDF' : format.value === 'odt' ? 'ODT' : 'Markdown')

function revokePreview() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
  previewKind.value = ''
  previewHtml.value = ''
}

function clearPreview() {
  if (busy.value) return
  previewToken += 1
  revokePreview()
  success.value = ''
  error.value = ''
}

function begin(label) {
  busy.value = true
  busyLabel.value = label
  error.value = ''
  success.value = ''
  state.isExporting = true
}

function end(token) {
  if (token !== previewToken) return
  busy.value = false
  busyLabel.value = ''
  state.isExporting = false
}

function requestClose() {
  if (busy.value) return
  previewToken += 1
  revokePreview()
  emit('close')
}

async function showPreview() {
  if (busy.value || format.value === 'odt') return
  const token = ++previewToken
  revokePreview()
  begin(t('download.generatingPreview'))
  try {
    if (format.value === 'md') {
      const html = await convertMermaidToSvgImages(renderedHtml.value)
      if (token !== previewToken) return
      previewHtml.value = html
      previewKind.value = 'md'
    } else {
      const blob = await createPdfBlob({ renderedHtml: renderedHtml.value, styles: state.styles })
      if (token !== previewToken) return
      previewUrl.value = URL.createObjectURL(blob)
      previewKind.value = 'pdf'
    }
  } catch (err) {
    if (token === previewToken) error.value = t('download.previewError', {
      error: err?.message ?? t('common.unknownError'),
    })
  } finally {
    end(token)
  }
}

async function download() {
  if (busy.value || !baseFilename.value.trim()) return
  const token = ++previewToken
  begin(t('download.downloading'))
  try {
    let blob
    if (format.value === 'pdf') {
      blob = await createPdfBlob({ renderedHtml: renderedHtml.value, styles: state.styles })
    } else if (format.value === 'odt') {
      const { createOdtBlob } = await import('../utils/odt')
      blob = await createOdtBlob({ renderedHtml: renderedHtml.value, styles: state.styles })
    } else {
      blob = new Blob([state.markdown], { type: 'text/markdown;charset=utf-8' })
    }
    if (token !== previewToken) return
    downloadBlob(blob, filename.value)
    if (format.value === 'pdf' && downloadSource.value) {
      const sourceBlob = new Blob([state.markdown], { type: 'text/markdown;charset=utf-8' })
      downloadBlob(sourceBlob, sourceFilename.value)
      success.value = t('download.successMultiple', {
        filename: filename.value,
        sourceFilename: sourceFilename.value,
      })
    } else {
      success.value = t('download.success', { filename: filename.value })
    }
  } catch (err) {
    if (token === previewToken) error.value = t('download.error', {
      error: err?.message ?? t('common.unknownError'),
    })
  } finally {
    end(token)
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') requestClose()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  previewToken += 1
  window.removeEventListener('keydown', onKeydown)
  revokePreview()
  if (busy.value) state.isExporting = false
})
</script>

<template>
  <div class="schema-modal-backdrop download-modal-backdrop" :lang="language" @click.self="requestClose">
    <section class="schema-modal download-modal" role="dialog" aria-modal="true" aria-labelledby="download-title">
      <header class="schema-modal-header">
        <h2 id="download-title">{{ t('download.title') }}</h2>
        <button class="btn btn-chip" type="button" :disabled="busy" @click="requestClose">{{ t('common.close') }}</button>
      </header>

      <div class="download-modal-body">
        <div class="download-settings">
          <label class="schema-field" for="download-filename">
            <span>{{ t('download.filename') }}</span>
            <input
              id="download-filename"
              v-model="baseFilename"
              class="download-name-input"
              type="text"
              autocomplete="off"
              :disabled="busy"
              @input="clearPreview"
            />
          </label>
          <label class="schema-field" for="download-format">
            <span>{{ t('download.format') }}</span>
            <select id="download-format" v-model="format" :disabled="busy" @change="clearPreview">
              <option value="pdf">PDF</option>
              <option value="md">Markdown (.md)</option>
              <option value="odt">{{ t('download.odt') }}</option>
            </select>
          </label>
          <div v-if="format === 'pdf'" class="download-source-option">
            <label class="download-source-checkbox">
              <input v-model="downloadSource" type="checkbox" :disabled="busy" />
              <span>{{ t('download.alsoSource') }}</span>
            </label>
            <span class="download-help" tabindex="0" :aria-label="t('download.sourceHelp')">
              <MaterialIcon name="help" />
              <span class="download-help-tooltip" role="tooltip">{{ t('download.sourceHelp') }}</span>
            </span>
          </div>
          <p class="download-filename">{{ t('download.file') }} <strong>{{ filename }}</strong><span v-if="format === 'pdf' && downloadSource"> + <strong>{{ sourceFilename }}</strong></span></p>
          <button class="btn" type="button" :disabled="busy || format === 'odt'" @click="showPreview">{{ t('download.finalPreview') }}</button>

          <div v-if="busy" class="export-loading download-progress" role="status" aria-live="polite">
            <span class="export-loading-label">{{ busyLabel }}</span>
            <div class="export-progress" role="progressbar" :aria-label="t('app.generatingFileLabel')" :aria-valuetext="t('app.inProgress')">
              <span class="export-progress-bar" />
            </div>
          </div>
          <p v-if="error" class="schema-error" role="alert">{{ error }}</p>
          <p v-if="success" class="download-success" role="status">{{ success }}</p>
        </div>

        <div v-if="previewKind" class="download-preview-panel">
          <span class="schema-label">{{ t('download.previewTitle', { filename: filename }) }}</span>
          <iframe
            v-if="previewKind === 'pdf'"
            class="download-pdf-preview"
            :src="previewUrl"
            :title="t('download.pdfPreviewTitle')"
          />
          <div
            v-else
            class="download-md-preview doc-body"
            v-html="previewHtml"
          />
        </div>
        <div v-else class="download-preview-placeholder">
          {{ format === 'odt' ? t('download.odtPreviewUnavailable') : t('download.previewPlaceholder') }}
        </div>
      </div>

      <footer class="schema-modal-footer">
        <button class="btn" type="button" :disabled="busy" @click="requestClose">{{ t('common.cancel') }}</button>
        <button
          class="btn btn-primary"
          type="button"
          :disabled="busy || !baseFilename.trim()"
          @click="download"
        >{{ t('download.action', { format: actionFormat }) }}</button>
      </footer>
    </section>
  </div>
</template>
