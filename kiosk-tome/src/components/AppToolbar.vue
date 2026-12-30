<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { isPhoneDevice } from '../composables/useDeviceOrientation'
import { setLanguage, SUPPORTED_LANGUAGES, useTranslation } from '../utils/traduction'
import MaterialIcon from './MaterialIcon.vue'

defineProps({
  zoom: { type: Number, required: true },
})
const emit = defineEmits(['download', 'import', 'zoom-in', 'zoom-out', 'zoom-reset', 'gui-toggle'])

const { state, newDocument } = useDocumentState()
const { t, language } = useTranslation()
const menuOpen = ref(false)
const isMobile = ref(isPhoneDevice())
const languageOptions = Object.values(SUPPORTED_LANGUAGES).map((option) => ({
  ...option,
  labelKey: option.code === 'fr' ? 'language.french' : 'language.english',
}))

function chooseMode(mode) {
  state.activeTab = mode
  menuOpen.value = false
}

function createNewDocument() {
  newDocument()
  menuOpen.value = false
}

function openImport() {
  menuOpen.value = false
  emit('import')
}

function openDownload() {
  menuOpen.value = false
  emit('download')
}

function onDocumentClick(event) {
  if (!event.target.closest?.('.app-menu-container')) menuOpen.value = false
}

function onKeydown(event) {
  if (event.key === 'Escape') menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <header class="app-header">
    <div class="logo">&gt; tome //</div>
    <div class="app-menu-container" :class="{ 'is-mobile-menu': isMobile }">
      <button
        class="btn hamburger-button"
        type="button"
        :aria-label="t('app.openMenu')"
        :aria-expanded="menuOpen"
        @click.stop="menuOpen = !menuOpen"
      >
        <MaterialIcon name="menu" />
        <span>{{ t('app.menu') }}</span>
      </button>
      <Transition name="app-menu">
        <div v-if="menuOpen" class="app-menu" @click.stop>
          <div class="app-menu-mobile-header">
            <span class="app-menu-mobile-title">{{ t('app.menu') }}</span>
            <button class="btn btn-chip app-menu-close" type="button" @click="menuOpen = false">
              <MaterialIcon name="close" />
              <span>{{ t('common.close') }}</span>
            </button>
          </div>
        <span class="app-menu-subtitle">{{ t('app.mode') }}</span>
        <div class="app-menu-modes">
          <button
            class="btn btn-chip"
            :class="{ 'btn-primary': state.activeTab === 'markdown' }"
            :aria-pressed="state.activeTab === 'markdown'"
            type="button"
            @click="chooseMode('markdown')"
          >Markdown</button>
          <button
            class="btn btn-chip"
            :class="{ 'btn-primary': state.activeTab === 'office' }"
            :aria-pressed="state.activeTab === 'office'"
            type="button"
            @click="chooseMode('office')"
          >Office</button>
          <button
            class="btn btn-chip"
            :class="{ 'btn-primary': state.activeTab === 'reading' }"
            :aria-pressed="state.activeTab === 'reading'"
            type="button"
            @click="chooseMode('reading')"
          >{{ t('app.reading') }}</button>
        </div>

        <span class="app-menu-separator" />
        <span class="app-menu-subtitle">{{ t('app.documentManagement') }}</span>
        <button class="app-menu-item" type="button" @click="createNewDocument">{{ t('app.newDocument') }}</button>
        <button class="app-menu-item" type="button" @click="openImport">{{ t('app.importDocument') }}</button>
        <button
          class="app-menu-item"
          type="button"
          :title="t('app.downloadMenuTitle')"
          :disabled="state.isExporting"
          @click="openDownload"
        >{{ t('app.download') }}</button>

        <span class="app-menu-separator" />
        <span class="app-menu-subtitle">{{ t('app.zoom') }}</span>
        <div class="app-menu-zoom">
          <button class="btn btn-icon" type="button" :aria-label="t('app.zoomOut')" @click="emit('zoom-out')"><MaterialIcon name="remove" /></button>
          <button
            class="btn btn-chip app-menu-zoom-value"
            type="button"
            :title="t('app.zoomResetTitle')"
            @click="emit('zoom-reset')"
          >{{ zoom }} %</button>
          <button class="btn btn-icon" type="button" :aria-label="t('app.zoomIn')" @click="emit('zoom-in')"><MaterialIcon name="add" /></button>
        </div>

        <span class="app-menu-separator" />
        <span class="app-menu-subtitle">{{ t('app.language') }}</span>
        <div class="app-menu-item app-menu-language">
          <select
            class="format-select"
            :value="language"
            :aria-label="t('app.language')"
            :title="t('app.languageTitle')"
            @change="setLanguage($event.target.value)"
          >
            <option
              v-for="option in languageOptions"
              :key="option.code"
              :value="option.code"
              :lang="option.code"
            >{{ t(option.labelKey) }}</option>
          </select>
        </div>

        <footer class="app-menu-footer">
          <div class="app-menu-footer-line">
            <span>&copy; 2026</span><span class="app-menu-dot">·</span><span>{{ t('app.license') }}</span><span class="app-menu-dot">·</span><span><a href="https://github.com/denispellon/kiosk-tome" target="_blank" rel="noopener noreferrer">Github</a></span><span class="app-menu-dot">·</span><span><a href="https://www.denispellon.fr" target="_blank" rel="noopener noreferrer">twonest</a></span>
          </div>
        </footer>
        </div>
      </Transition>
    </div>
  </header>
</template>
