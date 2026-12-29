<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDocumentState } from '../composables/useDocumentState'
import { isPhoneDevice } from '../composables/useDeviceOrientation'
import { assembleDocContent, buildDocCss, buildTocHtml, renderPaged } from '../utils/pagedRender'
import { convertMermaidToSvgImages } from '../utils/mermaid'
import { useTranslation } from '../utils/traduction'

const { state, toc, renderedHtml } = useDocumentState()
const { t, language } = useTranslation()

const PAGINATION_STYLE_KEYS = [
  'preset', 'fontFamily', 'fontSizePt', 'lineHeight', 'paragraphGap', 'headingScale',
  'pageFormat', 'marginMm', 'showToc', 'tocTitle', 'tocDepth', 'showPageNumber',
  'hideHeaderOnFirstPage', 'hideFooterOnFirstPage',
  'headerLeft', 'headerCenter', 'headerRight',
  'footerLeft', 'footerCenter', 'footerRight',
]

const frameRef = ref(null)
const stageRef = ref(null)
const viewportRef = ref(null)
const pageCount = ref(0)
const pagedRenderFailed = ref(false)
const naturalWidth = ref(0)
const naturalHeight = ref(0)
const availableWidth = ref(0)
const mobileLayout = ref(false)
let rerenderTimer = null
let layoutAnimation = null
let resizeObserver = null
let renderId = 0

// La pagination reste en A4 ; seule la boîte visible est réduite pour tenir
// dans la largeur du viewport. Sur grand écran, le zoom existant est conservé
// tant que la page tient déjà dans la largeur disponible.
const frameScale = computed(() => {
  const zoom = state.zoom / 100
  if (!naturalWidth.value || !availableWidth.value) return zoom
  const fitScale = Math.min(1, availableWidth.value / naturalWidth.value)
  if (!mobileLayout.value && fitScale === 1) return zoom
  return fitScale * Math.min(zoom, 1)
})

const frameStyle = computed(() => ({
  width: naturalWidth.value ? `${naturalWidth.value}px` : undefined,
  transform: `scale(${frameScale.value})`,
}))

const frameShellStyle = computed(() => {
  if (!naturalWidth.value || !naturalHeight.value || !availableWidth.value) return {}
  return {
    width: `${naturalWidth.value * frameScale.value}px`,
    height: `${naturalHeight.value * frameScale.value}px`,
  }
})

function updateLayout() {
  const frame = frameRef.value
  const stage = stageRef.value
  const page = frame?.querySelector('.pagedjs_page')
  if (!frame || !stage || !page) return

  const width = page.offsetWidth || frame.scrollWidth
  const height = frame.scrollHeight || frame.offsetHeight
  if (width > 0) naturalWidth.value = width
  if (height > 0) naturalHeight.value = height
  availableWidth.value = stage.clientWidth
}

function scheduleLayout() {
  if (layoutAnimation !== null) cancelAnimationFrame(layoutAnimation)
  layoutAnimation = requestAnimationFrame(() => {
    layoutAnimation = null
    updateLayout()
  })
}

async function renderPagedNow() {
  const id = ++renderId
  state.pagedBusy = true
  state.pagedError = ''
  pagedRenderFailed.value = false
  try {
    const html = await convertMermaidToSvgImages(renderedHtml.value)
    if (id !== renderId) return
    const content = assembleDocContent({
      renderedHtml: html,
      tocHtml: buildTocHtml(toc.value, state.styles),
    })
    await renderPaged({ content, css: buildDocCss(state.styles), container: frameRef.value })
    if (id !== renderId) return
    pageCount.value = frameRef.value?.querySelectorAll('.pagedjs_page').length ?? 0
    await nextTick()
    if (id === renderId) updateLayout()
  } catch (err) {
    if (id === renderId) {
      state.pagedError = err?.message || ''
      pagedRenderFailed.value = true
    }
  } finally {
    if (id === renderId) state.pagedBusy = false
  }
}

function scheduleRerender(delay = 450) {
  clearTimeout(rerenderTimer)
  rerenderTimer = setTimeout(() => {
    rerenderTimer = null
    renderPagedNow()
  }, delay)
}

onMounted(() => {
  mobileLayout.value = isPhoneDevice()
  renderPagedNow()
  if (typeof ResizeObserver !== 'undefined' && viewportRef.value) {
    resizeObserver = new ResizeObserver(scheduleLayout)
    resizeObserver.observe(viewportRef.value)
  }
  window.addEventListener('resize', scheduleLayout)
  window.addEventListener('orientationchange', scheduleLayout)
  window.screen?.orientation?.addEventListener?.('change', scheduleLayout)
})

onBeforeUnmount(() => {
  clearTimeout(rerenderTimer)
  if (layoutAnimation !== null) cancelAnimationFrame(layoutAnimation)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', scheduleLayout)
  window.removeEventListener('orientationchange', scheduleLayout)
  window.screen?.orientation?.removeEventListener?.('change', scheduleLayout)
  renderId += 1
  state.pagedBusy = false
})

watch(() => state.markdown, () => scheduleRerender())
watch(
  () => Object.fromEntries(PAGINATION_STYLE_KEYS.map((key) => [key, state.styles[key]])),
  () => scheduleRerender(120),
  { deep: true }
)
watch(language, () => scheduleRerender(0))
</script>

<template>
  <div class="preview-pane-inner">
    <div ref="viewportRef" class="preview-viewport">
      <div v-if="state.pagedBusy" class="paging-overlay">{{ t('preview.paginationBusy') }}</div>
      <div v-else-if="pagedRenderFailed" class="paging-error">
        {{ t('preview.renderError', { error: state.pagedError || t('preview.renderErrorFallback') }) }}
      </div>
      <div ref="stageRef" class="zoom-stage">
        <div class="zoom-frame-shell" :style="frameShellStyle">
          <div ref="frameRef" class="zoom-frame" :style="frameStyle" />
        </div>
      </div>
      <div v-if="pageCount && !state.pagedBusy" class="page-count">
        {{ pageCount > 1
          ? t('preview.pages', { count: pageCount })
          : t('preview.page', { count: pageCount })
        }}
      </div>
    </div>
  </div>
</template>
