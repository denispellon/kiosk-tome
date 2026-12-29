<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDocumentState, PRESETS } from '../composables/useDocumentState'
import MaterialIcon from './MaterialIcon.vue'
import HeaderFooterModal from './HeaderFooterModal.vue'
import { useTranslation } from '../utils/traduction'

const props = defineProps({
  mode: { type: String, default: 'markdown' },
  hasTocMarker: { type: Boolean, default: false },
  collapsed: { type: Boolean, default: false },
})
const emit = defineEmits(['place-toc', 'delete-toc', 'expand'])
const { t, language } = useTranslation()

const { state, applyPreset, resetStyles, canUndo, canRedo, undo, redo } = useDocumentState()

const openMenu = ref(null)
const headerFooterOpen = ref(false)

function changeMargin(delta) {
  const value = Number(state.styles.marginMm) + delta
  state.styles.marginMm = Math.min(40, Math.max(8, Math.round(value)))
}

function changeHeadingScale(delta) {
  const value = Number(state.styles.headingScale) + delta
  state.styles.headingScale = Math.min(1.6, Math.max(0.9, Math.round(value * 100) / 100))
}

function openHeaderFooter() {
  openMenu.value = null
  headerFooterOpen.value = true
}

function runTocAction() {
  openMenu.value = null
  emit(props.hasTocMarker ? 'delete-toc' : 'place-toc')
}

function toggle(name) {
  const opening = openMenu.value !== name
  openMenu.value = opening ? name : null
  if (opening && props.collapsed) emit('expand')
}

function runUndo() {
  openMenu.value = null
  undo()
}

function runRedo() {
  openMenu.value = null
  redo()
}

function onDocClick(event) {
  if (!event.target.closest?.('.sb-dd')) openMenu.value = null
}

watch(() => props.collapsed, (value) => {
  if (value) openMenu.value = null
})

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div class="style-bar" :lang="language" :class="{ 'is-collapsed': collapsed }">
    <div class="tool-button-group">
        <button class="btn btn-chip tool-button" type="button" :title="t('style.undoTitle')" :disabled="!canUndo" @click="runUndo">
          <MaterialIcon name="undo" /><span class="tool-label">{{ t('style.undo') }}</span>
        </button>
        <button class="btn btn-chip tool-button" type="button" :title="t('style.redoTitle')" :disabled="!canRedo" @click="runRedo">
          <MaterialIcon name="redo" /><span class="tool-label">{{ t('style.redo') }}</span>
        </button>
      </div>
      <span class="format-sep" />

      <div class="sb-dd" data-menu="preset">
        <button
          class="btn btn-chip tool-button sb-dd-btn"
          :class="{ 'btn-active': openMenu === 'preset' }"
          type="button"
          :title="t('style.presetsTitle')"
          :aria-expanded="openMenu === 'preset'"
          @click="toggle('preset')"
        >
          <MaterialIcon name="palette" /><span class="tool-label">{{ t('style.presets') }}</span><MaterialIcon class="sb-caret" name="expand_more" />
        </button>
        <Transition name="context-expand">
          <div v-if="openMenu === 'preset'" class="sb-dd-panel sb-dd-menu context-panel" @click.stop>
            <button
              v-for="(preset, id) in PRESETS"
              :key="id"
              class="sb-menu-item"
              :class="{ 'sb-menu-active': state.styles.preset === id }"
              type="button"
              @click="applyPreset(id); openMenu = null"
            ><span class="sb-menu-name">{{ t(`presets.${id}`) }}</span></button>
            <span class="sb-dd-sep" />
            <button class="sb-menu-item" type="button" @click="resetStyles(); openMenu = null">
              <span class="sb-menu-name">{{ t('style.reset') }}</span>
            </button>
          </div>
        </Transition>
      </div>

      <span class="format-sep" />

      <div class="sb-dd" data-menu="page">
        <button
          class="btn btn-chip tool-button sb-dd-btn"
          :class="{ 'btn-active': openMenu === 'page' }"
          type="button"
          :title="t('style.pageTitle')"
          :aria-expanded="openMenu === 'page'"
          @click="toggle('page')"
        >
          <MaterialIcon name="print" /><span class="tool-label">{{ t('style.margins') }}</span><MaterialIcon class="sb-caret" name="expand_more" />
        </button>
        <Transition name="context-expand">
          <div v-if="openMenu === 'page'" class="sb-dd-panel context-panel" @click.stop>
            <div class="sb-item">
              <label id="sb-margin-label">{{ t('style.marginsMm') }}</label>
              <div class="table-stepper sb-stepper" role="group" aria-labelledby="sb-margin-label">
                <button class="btn btn-icon" type="button" :aria-label="t('style.decreaseMargins')" :disabled="state.styles.marginMm <= 8" @click="changeMargin(-1)"><MaterialIcon name="remove" /></button>
                <span class="table-stepper-value" aria-live="polite">{{ state.styles.marginMm }} mm</span>
                <button class="btn btn-icon" type="button" :aria-label="t('style.increaseMargins')" :disabled="state.styles.marginMm >= 40" @click="changeMargin(1)"><MaterialIcon name="add" /></button>
              </div>
            </div>
            <div class="sb-item">
              <label id="sb-heading-scale-label">{{ t('style.headingScale') }}</label>
              <div class="table-stepper sb-stepper" role="group" aria-labelledby="sb-heading-scale-label">
                <button class="btn btn-icon" type="button" :aria-label="t('style.decreaseHeadingScale')" :disabled="state.styles.headingScale <= 0.9" @click="changeHeadingScale(-0.05)"><MaterialIcon name="remove" /></button>
                <span class="table-stepper-value" aria-live="polite">×{{ Number(state.styles.headingScale).toFixed(2) }}</span>
                <button class="btn btn-icon" type="button" :aria-label="t('style.increaseHeadingScale')" :disabled="state.styles.headingScale >= 1.6" @click="changeHeadingScale(0.05)"><MaterialIcon name="add" /></button>
              </div>
            </div>
          </div>
        </Transition>
      </div>

      <span class="format-sep" />

      <div class="sb-dd toc-tool" data-menu="toc">
        <button
          class="btn btn-chip tool-button sb-dd-btn"
          :class="{ 'btn-active': openMenu === 'toc' }"
          type="button"
          :title="t('style.tocOptions')"
          :aria-label="t('style.tocOptions')"
          :aria-expanded="openMenu === 'toc'"
          @mousedown.prevent
          @click="toggle('toc')"
        ><MaterialIcon name="toc" /><span class="tool-label">{{ t('style.toc') }}</span><MaterialIcon class="sb-caret" name="expand_more" /></button>
        <Transition name="context-expand">
          <div v-if="openMenu === 'toc'" class="sb-dd-panel context-panel" @click.stop>
            <button class="sb-menu-item toc-primary-action" type="button" @click="runTocAction">
              <MaterialIcon :name="hasTocMarker ? 'delete' : 'add'" />
              <span class="sb-menu-name">{{ hasTocMarker ? t('common.delete') : t('common.create') }}</span>
            </button>
            <div class="sb-item">
              <label for="sb-toc-title">{{ t('style.tocTitle') }}</label>
              <input id="sb-toc-title" v-model="state.styles.tocTitle" type="text" :placeholder="t('style.toc')" />
            </div>
            <div class="sb-item">
              <label for="sb-toc-depth">{{ t('style.tocDepth') }}</label>
              <select id="sb-toc-depth" v-model.number="state.styles.tocDepth">
                <option :value="1">H1</option>
                <option :value="2">H1–H2</option>
                <option :value="3">H1–H3</option>
              </select>
            </div>
            <button class="sb-menu-item" type="button" @click="state.styles.showToc = !state.styles.showToc; openMenu = null">
              {{ state.styles.showToc ? t('style.hideToc') : t('style.showToc') }}
            </button>
          </div>
        </Transition>
      </div>

      <span class="format-sep" />

      <div class="sb-dd hf-tool">
        <button
          class="btn btn-chip tool-button"
          type="button"
          :title="t('style.headerFooterTitle')"
          :aria-expanded="headerFooterOpen"
          @click="openHeaderFooter"
        >
          <MaterialIcon name="description" /><span class="tool-label">{{ t('style.headerFooter') }}</span>
        </button>
      </div>
  </div>
  <HeaderFooterModal v-if="headerFooterOpen" @close="headerFooterOpen = false" />
</template>
