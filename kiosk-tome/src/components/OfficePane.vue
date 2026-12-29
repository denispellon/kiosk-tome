<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { useDocumentState } from '../composables/useDocumentState'
import { useTranslation } from '../utils/traduction'
import { htmlToMarkdown } from '../utils/markdownSync'
import { richTextExtensions, updateTocMarkerHtml } from '../utils/richText'
import { buildTocHtml } from '../utils/pagedRender'
import { getPageGeometry, PX_PER_MM } from '../utils/officePagination'
import FormatToolbar from './FormatToolbar.vue'
import StyleBar from './StyleBar.vue'
import PaginationCalculator from './PaginationCalculator.vue'
import SchemaCreator from './SchemaCreator.vue'
import TableCreator from './TableCreator.vue'
import MaterialIcon from './MaterialIcon.vue'

defineProps({
  printCollapsed: { type: Boolean, default: false },
  mainCollapsed: { type: Boolean, default: false },
})
const emit = defineEmits(['toggle-print', 'toggle-main'])
const { t, language } = useTranslation()

const { state, renderedHtml, toc } = useDocumentState()
const schemaCreatorOpen = ref(false)
const schemaEditorTarget = ref(null)
const tableCreatorOpen = ref(false)
const officeContext = ref(null)
const officeContextInvalid = ref(true)
const calculatorRef = ref(null)
const markersRef = ref(null)
const pageCount = ref(1)
const paginationError = ref('')
const positionedMarkers = ref([])
const hasTocMarker = ref(false)
const hasEditorSelection = ref(false)
const tocPlacementNotice = ref(false)
let lastLocalMarkdown = null
let applyingExternalContent = false
let contextRevision = 0
let sheetObserver = null

const tocHtml = computed(() => {
  // Recalculer le sommaire même si son titre est un contenu utilisateur.
  void language.value
  return buildTocHtml(toc.value, state.styles)
})
const sheetViewportRef = ref(null)
const sheetFitScale = ref(1)
const officeSheetStyle = computed(() => {
  const geometry = getPageGeometry(state.styles)
  return {
    zoom: `${sheetFitScale.value * state.zoom / 100}`,
    '--page-margin': `${geometry.marginMm}mm`,
    '--page-width': `${geometry.pageWidthMm}mm`,
    '--page-height': `${geometry.pageHeightMm}mm`,
    '--content-height': `${geometry.contentHeightMm}mm`,
    '--header-offset': `${geometry.headerOffsetMm}mm`,
    '--footer-offset': `${geometry.footerOffsetMm}mm`,
  }
})
const officeMarkersStyle = computed(() => ({
  fontSize: `${Number(state.styles.fontSizePt) || 11}pt`,
}))

watch(tocHtml, (html) => updateTocMarkerHtml(html), { immediate: true })

function findTocMarker(instance) {
  let found = null
  instance.state.doc.descendants((node, pos) => {
    if (!found && node.type.name === 'tocMarker') found = { node, pos }
  })
  return found
}

function updateTocMarkerState(instance) {
  hasTocMarker.value = !!findTocMarker(instance)
}

function syncFromEditor(instance) {
  if (!instance) return
  updateTocMarkerState(instance)
  const markdown = htmlToMarkdown(instance.getHTML())
  lastLocalMarkdown = markdown
  if (state.markdown !== markdown) {
    state.markdown = markdown
  }
}

function updateContextFromEditor(instance, selectionChanged = false) {
  if (!instance || applyingExternalContent) return
  const { selection } = instance.state
  const type = instance.isActive('codeBlock') ? 'codeBlock' : instance.isActive('table') ? 'table' : 'block'
  const previous = officeContext.value
  const selectionMoved = selectionChanged && (
    !previous || previous.anchorOffset !== selection.from || previous.focusOffset !== selection.to || previous.type !== type
  )
  let index = 0
  let currentIndex = 0
  instance.state.doc.forEach((node, offset) => {
    if (selection.from >= offset && selection.from <= offset + node.nodeSize) currentIndex = index
    index += 1
  })
  const context = {
    type,
    index: currentIndex,
    rowIndex: -1,
    cellIndex: -1,
    anchorOffset: selection.from,
    focusOffset: selection.to,
    revision: selectionMoved ? ++contextRevision : contextRevision,
  }
  officeContext.value = context
  officeContextInvalid.value = false
}

function noteSelectionInteraction() {
  contextRevision += 1
  if (officeContext.value) {
    officeContext.value = { ...officeContext.value, revision: contextRevision }
  }
}

const editor = useEditor({
  extensions: richTextExtensions,
  content: renderedHtml.value,
  editorProps: {
    attributes: {
      class: 'doc rich-text-editor',
      'aria-label': t('office.documentLabel'),
      spellcheck: 'true',
    },
  },
  onTransaction: ({ editor: instance, transaction }) => {
    if (applyingExternalContent) return
    if (transaction.docChanged) {
      syncFromEditor(instance)
    }
    if (transaction.docChanged || instance.isFocused) updateContextFromEditor(instance)
    scheduleMarkerPosition()
  },
  onSelectionUpdate: ({ editor: instance }) => {
    if (!instance.isFocused) return
    hasEditorSelection.value = true
    officeContextInvalid.value = false
    updateContextFromEditor(instance, true)
  },
  onFocus: ({ editor: instance }) => {
    hasEditorSelection.value = true
    officeContextInvalid.value = false
    updateContextFromEditor(instance, true)
  },
})

watch(language, () => {
  editor.value?.view?.dom?.setAttribute('aria-label', t('office.documentLabel'))
  updateTocMarkerHtml(tocHtml.value)
  scheduleMarkerPosition()
})

watch(
  () => state.markdown,
  (value) => {
    const instance = editor.value
    if (!instance) return
    if (value === lastLocalMarkdown) {
      return
    }
    applyingExternalContent = true
    lastLocalMarkdown = value
    instance.commands.setContent(renderedHtml.value, { emitUpdate: false })
    nextTick(() => {
      applyingExternalContent = false
      updateTocMarkerState(instance)
      hasEditorSelection.value = false
      updateContextFromEditor(instance)
      scheduleMarkerPosition()
    })
  },
  { flush: 'sync' }
)

watch(() => state.zoom, scheduleMarkerPosition)
watch(() => state.styles.pageFormat, updateSheetFitScale)

function scheduleMarkerPosition() {
  calculatorRef.value?.refresh()
}

function handlePaginationUpdate(update) {
  pageCount.value = update.pageCount || 1
  positionedMarkers.value = update.markers || []
  paginationError.value = ''
}

function handlePaginationError(message) {
  paginationError.value = message || t('pagination.unavailable')
}

function handleGeneratedClick(event) {
  if (event.target.closest?.('.office-generated-toc, .office-running, .toc-marker-node')) {
    officeContextInvalid.value = true
    hasEditorSelection.value = false
  }
}

function placeToc() {
  const instance = editor.value
  if (!instance) return
  if (!hasEditorSelection.value || officeContextInvalid.value) {
    tocPlacementNotice.value = true
    return
  }

  const marker = findTocMarker(instance)
  const { from } = instance.state.selection
  if (marker && from >= marker.pos && from <= marker.pos + marker.node.nodeSize) {
    tocPlacementNotice.value = true
    return
  }

  tocPlacementNotice.value = false
  state.styles.showToc = true
  if (marker) {
    const insertPos = from > marker.pos ? from - marker.node.nodeSize : from
    instance.chain()
      .focus()
      .deleteRange({ from: marker.pos, to: marker.pos + marker.node.nodeSize })
      .insertContentAt(insertPos, { type: 'tocMarker' })
      .run()
  } else {
    instance.chain().focus().insertContentAt(from, { type: 'tocMarker' }).run()
  }
  hasTocMarker.value = true
  refreshPreview()
}

function deleteToc() {
  const instance = editor.value
  if (!instance) return
  const marker = findTocMarker(instance)
  if (marker) {
    instance.chain()
      .focus()
      .deleteRange({ from: marker.pos, to: marker.pos + marker.node.nodeSize })
      .run()
  }
  hasTocMarker.value = false
  state.styles.showToc = false
  refreshPreview()
}

function refreshPreview() {
  nextTick(scheduleMarkerPosition)
}

function updateImage(event) {
  event.stopPropagation()
  const { pos, src, alt } = event.detail ?? {}
  const instance = editor.value
  if (!instance || !Number.isInteger(pos) || typeof src !== 'string' || !src) return
  const node = instance.state.doc.nodeAt(pos)
  if (node?.type.name !== 'image') return
  instance.commands.command(({ tr }) => {
    tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      src,
      alt: alt || node.attrs.alt || '',
      width: null,
      height: null,
    })
    return true
  })
  refreshPreview()
}

function openSchemaCreator() {
  schemaEditorTarget.value = null
  schemaCreatorOpen.value = true
}

function openSchemaEditor(event) {
  const { pos, source } = event.detail ?? {}
  if (!Number.isInteger(pos)) return
  schemaEditorTarget.value = { pos, source }
  schemaCreatorOpen.value = true
}

function closeSchemaCreator() {
  schemaCreatorOpen.value = false
  schemaEditorTarget.value = null
}

function updateSheetFitScale() {
  const viewport = sheetViewportRef.value
  if (!viewport) return
  const viewportStyle = getComputedStyle(viewport)
  const sheet = viewport.querySelector('.office-sheet')
  const sheetOffset = sheet ? Math.abs(Number.parseFloat(getComputedStyle(sheet).left) || 0) : 0
  const horizontalPadding = (Number.parseFloat(viewportStyle.paddingLeft) || 0) +
    (Number.parseFloat(viewportStyle.paddingRight) || 0)
  const availableWidth = Math.max(1, viewport.clientWidth - horizontalPadding - sheetOffset)
  const pageWidthPx = getPageGeometry(state.styles).pageWidthMm * PX_PER_MM
  sheetFitScale.value = Math.min(1, availableWidth / pageWidthPx)
  nextTick(scheduleMarkerPosition)
}

onMounted(() => {
  if (editor.value) updateTocMarkerState(editor.value)
  updateSheetFitScale()
  if (sheetViewportRef.value && typeof ResizeObserver !== 'undefined') {
    sheetObserver = new ResizeObserver(updateSheetFitScale)
    sheetObserver.observe(sheetViewportRef.value)
  }
  scheduleMarkerPosition()
})

onBeforeUnmount(() => {
  updateTocMarkerHtml('')
  sheetObserver?.disconnect()
})
</script>

<template>
  <section
    :lang="language"
    class="pane-card office-column side-workspace"
    :class="{ 'print-is-collapsed': printCollapsed, 'main-is-collapsed': mainCollapsed }"
  >
    <aside class="side-toolbar print-sidebar" :class="{ 'is-collapsed': printCollapsed }">
      <button
        class="btn btn-icon sidebar-toggle print-sidebar-toggle"
        type="button"
        :aria-label="printCollapsed ? t('office.showPrintBar') : t('office.hidePrintBar')"
        :aria-expanded="!printCollapsed"
        @click="emit('toggle-print')"
      >
        <MaterialIcon :name="printCollapsed ? 'chevron_right' : 'chevron_left'" />
      </button>
      <StyleBar
        mode="office"
        :collapsed="printCollapsed"
        :has-toc-marker="hasTocMarker"
        @place-toc="placeToc"
        @delete-toc="deleteToc"
        @expand="emit('toggle-print')"
      />
    </aside>

    <div class="office-main-area">
      <div v-if="tocPlacementNotice" class="toc-placement-notice" role="status">
        {{ t('office.tocPlacementNotice') }}
        <button type="button" @click="tocPlacementNotice = false">{{ t('common.close') }}</button>
      </div>

      <div v-if="paginationError" class="pagination-status" role="status">
        {{ t('office.paginationWarning') }}
      </div>

      <div ref="sheetViewportRef" class="office-continuous-viewport">
      <div class="office-sheet-row">
        <div class="office-page-balance" aria-hidden="true" />
        <div class="rich-sheet office-sheet" :style="officeSheetStyle" @mousedown="noteSelectionInteraction" @click="handleGeneratedClick" @edit-mermaid="openSchemaEditor" @update-image="updateImage">
          <div
            v-if="!state.styles.hideHeaderOnFirstPage"
            class="office-running office-running-header"
            contenteditable="false"
          >
            <span class="rhe rhe-header-left">{{ state.styles.headerLeft }}</span>
            <span class="rhe rhe-header-center">{{ state.styles.headerCenter }}</span>
            <span class="rhe rhe-header-right">{{ state.styles.headerRight }}</span>
          </div>
          <div
            v-if="tocHtml && !hasTocMarker"
            class="office-generated-toc office-generated-toc-auto"
            contenteditable="false"
            v-html="tocHtml"
          />
          <EditorContent :editor="editor" />
          <div
            v-if="!state.styles.hideFooterOnFirstPage"
            class="office-running office-running-footer"
            contenteditable="false"
          >
            <span class="rhe rhe-footer-left">{{ state.styles.footerLeft }}</span>
            <span class="rhe rhe-footer-center">{{ state.styles.footerCenter }}</span>
            <span v-if="state.styles.showPageNumber" class="rhe rhe-footer-right">{{ t('office.pageCounter', { page: 1, pages: pageCount }) }}</span>
            <span v-else class="rhe rhe-footer-right">{{ state.styles.footerRight }}</span>
          </div>
          <div ref="markersRef" class="office-page-break-lines" :style="officeMarkersStyle" aria-hidden="true">
            <div
              v-for="(marker, index) in positionedMarkers"
              :key="`${marker.page}-${index}`"
              class="office-page-next-indicator"
              :style="{ top: `${marker.top}px` }"
            ><div class="office-page-frame">{{ t('office.nextPage', { type: marker.manual ? t('office.manualBreak') : t('office.automaticBreak') }) }}</div></div>
          </div>
        </div>
      </div>
      </div>
    </div>

    <aside class="side-toolbar format-sidebar" :class="{ 'is-collapsed': mainCollapsed }">
      <button
        class="btn btn-icon sidebar-toggle format-sidebar-toggle"
        type="button"
        :aria-label="mainCollapsed ? t('office.showMainBar') : t('office.hideMainBar')"
        :aria-expanded="!mainCollapsed"
        @click="emit('toggle-main')"
      >
        <MaterialIcon :name="mainCollapsed ? 'chevron_left' : 'chevron_right'" />
      </button>
      <FormatToolbar
        :editor="editor"
        :context="officeContext"
        :context-invalid="officeContextInvalid"
        mode="office"
        :collapsed="mainCollapsed"
        @create-schema="openSchemaCreator"
        @create-table="tableCreatorOpen = true"
        @command="refreshPreview"
        @expand="emit('toggle-main')"
      />
    </aside>

    <PaginationCalculator ref="calculatorRef" :editor="editor" :container="markersRef" @update="handlePaginationUpdate" @error="handlePaginationError" />
    <SchemaCreator
      v-if="schemaCreatorOpen"
      :editor="editor"
      :initial-source="schemaEditorTarget?.source || ''"
      :edit-position="schemaEditorTarget?.pos ?? null"
      @inserted="refreshPreview"
      @close="closeSchemaCreator"
    />
    <TableCreator
      v-if="tableCreatorOpen"
      :editor="editor"
      @inserted="refreshPreview"
      @close="tableCreatorOpen = false"
    />
  </section>
</template>
