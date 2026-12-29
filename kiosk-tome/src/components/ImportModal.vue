<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

const emit = defineEmits(['close', 'imported'])
const { importDocumentFile } = useDocumentState()
const { t, language } = useTranslation()
const fileInput = ref(null)
const selectedFile = ref(null)
const busy = ref(false)
const dragging = ref(false)
const error = ref('')
const success = ref('')

function isSupported(file) {
  if (!file) return false
  const extension = file.name?.split('.').pop()?.toLowerCase()
  return ['md', 'markdown', 'txt', 'odt'].includes(extension) ||
    file.type === 'application/vnd.oasis.opendocument.text'
}

function selectFile(file) {
  error.value = ''
  success.value = ''
  if (!file) return
  if (!isSupported(file)) {
    selectedFile.value = null
    error.value = t('import.invalidType')
    return
  }
  selectedFile.value = file
}

function openFilePicker() {
  if (!busy.value) fileInput.value?.click()
}

function onFileChange(event) {
  selectFile(event.target.files?.[0])
  event.target.value = ''
}

function onDrop(event) {
  dragging.value = false
  if (busy.value) return
  selectFile(event.dataTransfer?.files?.[0])
}

function onDragOver(event) {
  if (busy.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dragging.value = true
}

function requestClose() {
  if (!busy.value) emit('close')
}

async function importFile() {
  if (!selectedFile.value || busy.value) return
  const file = selectedFile.value
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    await importDocumentFile(file)
    success.value = t('import.success', { filename: file.name })
    selectedFile.value = null
    emit('imported', file)
  } catch (err) {
    error.value = t('import.error', {
      error: err?.message || t('common.unknownError'),
    })
  } finally {
    busy.value = false
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') requestClose()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="schema-modal-backdrop import-modal-backdrop" :lang="language" @click.self="requestClose">
    <section class="schema-modal import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title" :aria-busy="busy">
      <header class="schema-modal-header">
        <h2 id="import-title">{{ t('import.title') }}</h2>
        <button class="btn btn-chip" type="button" :disabled="busy" @click="requestClose">{{ t('common.close') }}</button>
      </header>

      <div class="schema-modal-body import-modal-body">
        <input
          ref="fileInput"
          type="file"
          accept=".md,.markdown,.txt,.odt,application/vnd.oasis.opendocument.text"
          hidden
          @change="onFileChange"
        />
        <div
          class="import-dropzone"
          :class="{ 'is-dragging': dragging }"
          role="button"
          tabindex="0"
          :aria-label="t('import.choose')"
          @click="openFilePicker"
          @keydown.enter.prevent="openFilePicker"
          @keydown.space.prevent="openFilePicker"
          @dragenter.prevent="onDragOver"
          @dragover.prevent="onDragOver"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <MaterialIcon name="upload_file" />
          <strong>{{ t('import.dropzone') }}</strong>
          <span>{{ t('import.formats') }}</span>
          <span class="import-choose-label">{{ t('import.choose') }}</span>
        </div>

        <p v-if="selectedFile" class="import-selected">{{ t('import.selected', { filename: selectedFile.name }) }}</p>
        <div v-if="busy" class="export-loading import-progress" role="status" aria-live="polite">
          <span class="export-loading-label">{{ t('import.busy') }}</span>
          <div class="export-progress"><span class="export-progress-bar" /></div>
        </div>
        <p v-if="error" class="schema-error" role="alert">{{ error }}</p>
        <p v-if="success" class="download-success" role="status">{{ success }}</p>
      </div>

      <footer class="schema-modal-footer">
        <button class="btn" type="button" :disabled="busy" @click="requestClose">{{ t('common.cancel') }}</button>
        <button class="btn btn-primary" type="button" :disabled="!selectedFile || busy" @click="importFile">{{ t('import.action') }}</button>
      </footer>
    </section>
  </div>
</template>
