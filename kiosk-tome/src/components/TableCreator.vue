<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

const { t, language } = useTranslation()
const props = defineProps({
  editor: { type: Object, default: null },
})
const emit = defineEmits(['close', 'inserted'])

const rows = ref(3)
const columns = ref(2)
const headerRow = ref(true)
const error = ref('')

function changeRows(delta) {
  rows.value = Math.min(100, Math.max(1, rows.value + delta))
  error.value = ''
}

function changeColumns(delta) {
  columns.value = Math.min(50, Math.max(1, columns.value + delta))
  error.value = ''
}

function insertTable() {
  const rowCount = Number(rows.value)
  const columnCount = Number(columns.value)
  if (!Number.isInteger(rowCount) || rowCount < 1 || rowCount > 100) {
    error.value = t('table.rowsError', { min: 1, max: 100 })
    return
  }
  if (!Number.isInteger(columnCount) || columnCount < 1 || columnCount > 50) {
    error.value = t('table.columnsError', { min: 1, max: 50 })
    return
  }
  if (!props.editor) {
    error.value = t('table.editorUnavailable')
    return
  }
  const inserted = props.editor.chain().focus().insertTable({
    rows: rowCount,
    cols: columnCount,
    withHeaderRow: headerRow.value,
  }).run()
  if (!inserted) {
    error.value = t('table.insertError')
    return
  }
  emit('inserted')
  emit('close')
}

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="schema-modal-backdrop" :lang="language" @click.self="emit('close')">
    <section class="schema-modal table-modal" role="dialog" aria-modal="true" aria-labelledby="table-title">
      <header class="schema-modal-header">
        <h2 id="table-title">{{ t('table.createTitle') }}</h2>
        <button class="btn btn-chip" type="button" @click="emit('close')">{{ t('common.close') }}</button>
      </header>

      <div class="schema-modal-body table-modal-body">
        <div class="schema-form">
          <div class="schema-field table-field">
            <span id="table-rows-label">{{ t('table.rows') }}</span>
            <div class="table-stepper" role="group" aria-labelledby="table-rows-label">
              <button class="btn btn-icon" type="button" :aria-label="t('table.decreaseRows')" :disabled="rows <= 1" @click="changeRows(-1)"><MaterialIcon name="remove" /></button>
              <span class="table-stepper-value" aria-live="polite">{{ rows }}</span>
              <button class="btn btn-icon" type="button" :aria-label="t('table.increaseRows')" :disabled="rows >= 100" @click="changeRows(1)"><MaterialIcon name="add" /></button>
            </div>
          </div>
          <div class="schema-field table-field">
            <span id="table-columns-label">{{ t('table.columns') }}</span>
            <div class="table-stepper" role="group" aria-labelledby="table-columns-label">
              <button class="btn btn-icon" type="button" :aria-label="t('table.decreaseColumns')" :disabled="columns <= 1" @click="changeColumns(-1)"><MaterialIcon name="remove" /></button>
              <span class="table-stepper-value" aria-live="polite">{{ columns }}</span>
              <button class="btn btn-icon" type="button" :aria-label="t('table.increaseColumns')" :disabled="columns >= 50" @click="changeColumns(1)"><MaterialIcon name="add" /></button>
            </div>
          </div>
          <label class="schema-check">
            <input v-model="headerRow" type="checkbox" />
            <span>{{ t('table.headerRow') }}</span>
          </label>
          <p class="table-modal-help">{{ t('table.help') }}</p>
          <p v-if="error" class="schema-error" role="alert">{{ error }}</p>
        </div>
      </div>

      <footer class="schema-modal-footer">
        <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn btn-primary" type="button" @click="insertTable">{{ t('table.insert') }}</button>
      </footer>
    </section>
  </div>
</template>
