<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTranslation } from '../utils/traduction'

const props = defineProps({
  editor: { type: Object, default: null },
  initialHref: { type: String, default: '' },
  hasLink: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'saved', 'deleted'])
const { t, language } = useTranslation()
const url = ref(props.initialHref)
const existing = ref(props.hasLink || Boolean(props.initialHref))
const inputRef = ref(null)
const error = ref('')

function requestClose() {
  emit('close')
}

function save() {
  error.value = ''
  const href = url.value.trim()
  if (!href) {
    error.value = t('link.urlRequired')
    return
  }
  if (!props.editor) {
    error.value = t('link.editorUnavailable')
    return
  }
  try {
    if (existing.value) {
      const updated = props.editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
      if (!updated) {
        error.value = t('link.saveError')
        return
      }
    } else if (!props.editor.state.selection.empty) {
      const updated = props.editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
      if (!updated) {
        error.value = t('link.saveError')
        return
      }
    } else {
      const from = props.editor.state.selection.from
      const inserted = props.editor.chain().focus().insertContentAt(from, {
        type: 'text',
        text: href,
        marks: [{ type: 'link', attrs: { href } }],
      }).run()
      if (!inserted) {
        error.value = t('link.saveError')
        return
      }
    }
    emit('saved')
  } catch {
    error.value = t('link.saveError')
  }
}

function deleteLink() {
  error.value = ''
  if (!props.editor || !existing.value) return
  try {
    const deleted = props.editor.chain().focus().extendMarkRange('link').unsetLink().run()
    if (!deleted) {
      error.value = t('link.deleteError')
      return
    }
    emit('deleted')
  } catch {
    error.value = t('link.deleteError')
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') requestClose()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  nextTick(() => {
    inputRef.value?.focus()
    inputRef.value?.select()
  })
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="schema-modal-backdrop link-modal-backdrop" :lang="language" @click.self="requestClose">
    <section class="schema-modal link-modal" role="dialog" aria-modal="true" aria-labelledby="link-title">
      <header class="schema-modal-header">
        <h2 id="link-title">{{ existing ? t('link.editTitle') : t('link.title') }}</h2>
        <button class="btn btn-chip" type="button" @click="requestClose">{{ t('common.close') }}</button>
      </header>

      <div class="schema-modal-body link-modal-body">
        <div class="schema-form link-form">
          <label class="schema-field link-field" for="link-url">
            <span>{{ t('link.url') }}</span>
            <input
              id="link-url"
              ref="inputRef"
              v-model="url"
              type="text"
              inputmode="url"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('link.urlPlaceholder')"
              @input="error = ''"
              @keydown.enter.prevent="save"
            />
          </label>
          <p v-if="error" class="schema-error" role="alert">{{ error }}</p>
        </div>
      </div>

      <footer class="schema-modal-footer">
        <button v-if="existing" class="btn link-delete-button" type="button" @click="deleteLink">{{ t('link.delete') }}</button>
        <button class="btn" type="button" @click="requestClose">{{ t('common.cancel') }}</button>
        <button class="btn btn-primary" type="button" @click="save">{{ t('link.save') }}</button>
      </footer>
    </section>
  </div>
</template>
