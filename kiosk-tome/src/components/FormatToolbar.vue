<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import { FONT_OPTIONS, useDocumentState } from '../composables/useDocumentState'
import { useEditorTarget } from '../composables/useEditorTarget'
import MaterialIcon from './MaterialIcon.vue'
import ColorPalette from './ColorPalette.vue'
import LinkModal from './LinkModal.vue'
import { DEFAULT_CODE_LANGUAGE } from '../utils/codeBlock'
import { useTranslation } from '../utils/traduction'

const { t, language } = useTranslation()

const props = defineProps({
  editor: { type: Object, default: null },
  context: { type: Object, default: null },
  contextInvalid: { type: Boolean, default: false },
  mode: { type: String, default: 'markdown' },
  collapsed: { type: Boolean, default: false },
})
const emit = defineEmits(['create-schema', 'create-table', 'command', 'before-command', 'expand'])

const { state } = useDocumentState()
const { getTarget } = useEditorTarget()
const titleOpen = ref(false)
const fontOpen = ref(false)
const linkOpen = ref(false)
const linkInitialHref = ref('')
const linkHasLink = ref(false)
const FONT_SIZES = [8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 14, 15, 16, 18]
const LINE_HEIGHTS = [1, 1.15, 1.3, 1.4, 1.5, 1.6, 1.75, 2]
const inlineMarkdown = new MarkdownIt({ html: true, linkify: true })
const isTableContext = computed(() => props.mode === 'office' && props.context?.type === 'table')
const contextDismissed = ref(false)
const showTableContext = computed(() => !props.collapsed && isTableContext.value && !contextDismissed.value && !fontOpen.value && !titleOpen.value)
const inlineStyleRevision = ref(0)
const TEXT_COLOR_OPTIONS = [
  { value: '#000000', labelKey: 'colors.black' },
  { value: '#cf222e', labelKey: 'colors.red' },
  { value: '#1a7f37', labelKey: 'colors.green' },
  { value: '#0969da', labelKey: 'colors.blue' },
  { value: '#8250df', labelKey: 'colors.violet' },
]
const HIGHLIGHT_COLOR_OPTIONS = [
  { value: '#ffeb3b', labelKey: 'colors.yellow' },
  { value: '#69f0ae', labelKey: 'colors.green' },
  { value: '#ffab40', labelKey: 'colors.orange' },
  { value: '#40c4ff', labelKey: 'colors.blue' },
  { value: '#ff80ab', labelKey: 'colors.pink' },
]
const currentTextColor = computed(() => {
  void inlineStyleRevision.value
  if (props.mode !== 'office' || !props.editor) return ''
  return props.editor.getAttributes('textStyle').color || ''
})
const currentHighlightColor = computed(() => {
  void inlineStyleRevision.value
  if (props.mode !== 'office' || !props.editor?.isActive('highlight')) return ''
  return props.editor.getAttributes('highlight').color || '#ffeb3b'
})
const currentFontSize = computed(() => {
  void inlineStyleRevision.value
  if (props.mode !== 'office' || !props.editor) return `${state.styles.fontSizePt}pt`
  return props.editor.getAttributes('textStyle').fontSize || `${state.styles.fontSizePt}pt`
})

function optionsWithCurrent(options, current) {
  if (!current || options.some((option) => option.value.toLowerCase() === current.toLowerCase())) return options
  return [{ value: current, label: current }, ...options]
}

const textColorOptions = computed(() => {
  void language.value
  const options = TEXT_COLOR_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))
  return optionsWithCurrent(options, currentTextColor.value)
})
const highlightColorOptions = computed(() => {
  void language.value
  const options = HIGHLIGHT_COLOR_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))
  return optionsWithCurrent(options, currentHighlightColor.value)
})

function applyFontSize(event) {
  if (props.mode !== 'office' || !props.editor) return
  const value = event.target.value
  emit('before-command', 'font-size')
  const chain = props.editor.chain().focus()
  if (value) chain.setFontSize(value)
  else chain.unsetFontSize()
  chain.run()
  emit('command', 'font-size')
}

function applyTextColor(value) {
  if (props.mode !== 'office' || !props.editor) return
  emit('before-command', 'text-color')
  const chain = props.editor.chain().focus()
  if (value) chain.setColor(value)
  else chain.unsetColor()
  chain.run()
  emit('command', 'text-color')
}

function applyHighlight(value) {
  if (props.mode !== 'office' || !props.editor) return
  emit('before-command', 'highlight')
  const chain = props.editor.chain().focus()
  if (value) chain.setHighlight({ color: value })
  else chain.unsetHighlight()
  chain.run()
  emit('command', 'highlight')
}

let observedEditor = null

function preserveSelection(event) {
  // Garder la sélection du document pendant le clic sur un bouton. La
  // repagination est demandée explicitement après la commande dans Office.
  if (event.target.closest('button')) event.preventDefault()
}

function closeMenus() {
  fontOpen.value = false
  titleOpen.value = false
}

function toggleMenu(name) {
  const opening = name === 'font' ? !fontOpen.value : !titleOpen.value
  fontOpen.value = name === 'font' && opening
  titleOpen.value = name === 'title' && opening
  contextDismissed.value = opening
  if (opening && props.collapsed) emit('expand')
}

function syncEditorState() {
  inlineStyleRevision.value += 1
}
watch(
  [() => props.context?.type, () => props.context?.revision],
  () => {
    contextDismissed.value = false
  }
)
watch(() => props.collapsed, (value) => {
  if (value) {
    closeMenus()
    contextDismissed.value = true
  } else {
    contextDismissed.value = false
  }
})

watch(
  () => props.editor,
  (instance) => {
    observedEditor?.off('selectionUpdate', syncEditorState)
    observedEditor?.off('transaction', syncEditorState)
    observedEditor = instance ?? null
    observedEditor?.on('selectionUpdate', syncEditorState)
    observedEditor?.on('transaction', syncEditorState)
    syncEditorState()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  observedEditor?.off('selectionUpdate', syncEditorState)
  observedEditor?.off('transaction', syncEditorState)
})

// ---- Mode Markdown : insertion de syntaxe dans la source ----

function mdApply(transform) {
  const el = getTarget()
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = state.markdown.slice(start, end)
  const result = transform(selected, state.markdown, start, end)
  state.markdown = result.text
  requestAnimationFrame(() => {
    el.focus()
    el.setSelectionRange(result.selStart, result.selEnd)
  })
}

function mdWrap(before, after = before, placeholder = t('markdown.textPlaceholder')) {
  mdApply((sel, src, start, end) => {
    const inner = sel || placeholder
    const text = src.slice(0, start) + before + inner + after + src.slice(end)
    return { text, selStart: start + before.length, selEnd: start + before.length + inner.length }
  })
}

function mdPrefix(prefix, numbered = false) {
  mdApply((sel, src, start, end) => {
    const lineStart = src.lastIndexOf('\n', start - 1) + 1
    const nextNewline = src.indexOf('\n', end)
    const lineEnd = nextNewline === -1 ? src.length : nextNewline
    const currentLines = sel || src.slice(lineStart, lineEnd) || t('markdown.textPlaceholder')
    const out = currentLines.split('\n').map((line, index) => {
      const clean = line.replace(/^(#{1,6}\s|>\s|[-*+]\s|\d+\.\s)/, '')
      return numbered ? `${index + 1}. ${clean}` : `${prefix}${clean}`
    })
    const insertion = out.join('\n')
    return {
      text: src.slice(0, lineStart) + insertion + src.slice(lineEnd),
      selStart: lineStart,
      selEnd: lineStart + insertion.length,
    }
  })
}

function mdAlign(alignment) {
  mdApply((sel, src, start, end) => {
    const lineStart = src.lastIndexOf('\n', start - 1) + 1
    const nextNewline = src.indexOf('\n', end)
    const lineEnd = nextNewline === -1 ? src.length : nextNewline
    const current = sel || src.slice(lineStart, lineEnd) || t('markdown.textPlaceholder')
    const blocks = current.split('\n').map((line) => {
      if (/^<(p|h[1-6])\b[^>]*style="text-align:/i.test(line)) {
        return line.replace(/text-align:\s*[^;"']+/, `text-align: ${alignment}`)
      }
      const heading = line.match(/^(#{1,6})\s+(.*)$/)
      if (heading) {
        const level = heading[1].length
        return `<h${level} style="text-align: ${alignment}">${inlineMarkdown.renderInline(heading[2])}</h${level}>`
      }
      return `<p style="text-align: ${alignment}">${inlineMarkdown.renderInline(line)}</p>`
    }).join('\n\n')
    return {
      text: src.slice(0, lineStart) + blocks + src.slice(lineEnd),
      selStart: lineStart,
      selEnd: lineStart + blocks.length,
    }
  })
}

function mdInsert(snippet) {
  mdApply((sel, src, start, end) => {
    const before = src.slice(0, start)
    const after = src.slice(end)
    const beforeGap = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
    const afterGap = after && !after.startsWith('\n\n') ? (after.startsWith('\n') ? '\n' : '\n\n') : ''
    const insertion = `${beforeGap}${snippet}${afterGap}`
    const cursor = start + beforeGap.length + snippet.length
    return { text: before + insertion + after, selStart: cursor, selEnd: cursor }
  })
}

function mdLink() {
  mdApply((sel, src, start, end) => {
    const label = sel || t('markdown.linkPlaceholder')
    const insertion = `[${label}](https://example.com)`
    const text = src.slice(0, start) + insertion + src.slice(end)
    return {
      text,
      selStart: start + label.length + 3,
      selEnd: start + label.length + 3 + 'https://example.com'.length,
    }
  })
}

function tableSnippet() {
  return `| ${t('markdown.columnA')} | ${t('markdown.columnB')} |\n| --- | --- |\n| ${t('markdown.value')} | ${t('markdown.value')} |`
}

function codeSnippet() {
  return '```' + DEFAULT_CODE_LANGUAGE + '\n\n```'
}

function markdownFmt(kind) {
  if (kind.startsWith('align-')) {
    mdAlign(kind.slice('align-'.length))
    return
  }
  switch (kind) {
    case 'bold': return mdWrap('**', '**', t('markdown.boldPlaceholder'))
    case 'italic': return mdWrap('*', '*', t('markdown.italicPlaceholder'))
    case 'strike': return mdWrap('~~', '~~', t('markdown.strikethroughPlaceholder'))
    case 'h1': return mdPrefix('# ')
    case 'h2': return mdPrefix('## ')
    case 'h3': return mdPrefix('### ')
    case 'h4': return mdPrefix('#### ')
    case 'h5': return mdPrefix('##### ')
    case 'h6': return mdPrefix('###### ')
    case 'ul': return mdPrefix('- ')
    case 'ol': return mdPrefix('', true)
    case 'quote': return mdPrefix('> ')
    case 'code': return mdWrap('`', '`', '')
    case 'pre': return mdInsert(codeSnippet())
    case 'link': return mdLink()
    case 'table': return mdInsert(tableSnippet())
    case 'hr': return mdInsert('---')
    case 'pagebreak': return mdInsert('=== pagebreak ===')
    default: return
  }
}

// ---- Mode Office : commandes TipTap ----

function richFmt(kind) {
  const editor = props.editor
  if (!editor) return
  if (/^h[1-6]$/.test(kind)) {
    editor.chain().toggleHeading({ level: Number(kind.slice(1)) }).run()
    return
  }
  if (kind.startsWith('align-')) {
    editor.chain().setTextAlign(kind.slice('align-'.length)).run()
    return
  }
  const chain = editor.chain()
  switch (kind) {
    case 'bold': chain.toggleBold(); break
    case 'italic': chain.toggleItalic(); break
    case 'underline': chain.toggleUnderline(); break
    case 'strike': chain.toggleStrike(); break
    case 'ul': chain.toggleBulletList(); break
    case 'ol': chain.toggleOrderedList(); break
    case 'quote': chain.toggleBlockquote(); break
    case 'code':
      if (editor.state.selection.empty && !editor.isActive('code')) {
        const from = editor.state.selection.from
        chain
          .insertContentAt(from, { type: 'text', text: ' ', marks: [{ type: 'code' }] })
          .setTextSelection(from + 1)
      } else {
        chain.toggleCode()
      }
      break
    case 'pre':
      chain.toggleCodeBlock({ language: DEFAULT_CODE_LANGUAGE })
      break
    case 'hr': chain.setHorizontalRule(); break
    case 'pagebreak': chain.insertContent({ type: 'pageBreak' }); break
    case 'image':
      chain.insertContent({
        type: 'image',
        attrs: { src: '', alt: '', title: '', width: null, height: null },
      })
      break
    case 'table': chain.insertTable({ rows: 3, cols: 2, withHeaderRow: true }); break
    case 'row-before': chain.addRowBefore(); break
    case 'row-after': chain.addRowAfter(); break
    case 'column-before': chain.addColumnBefore(); break
    case 'column-after': chain.addColumnAfter(); break
    default: return
  }
  chain.run()
}

function openLinkModal() {
  linkInitialHref.value = props.editor?.getAttributes('link').href || ''
  linkHasLink.value = Boolean(props.editor?.isActive('link') || linkInitialHref.value)
  linkOpen.value = true
  emit('before-command', 'link')
}

function linkChanged() {
  linkOpen.value = false
  emit('command', 'link')
}

function fmt(kind) {
  closeMenus()
  if (kind === 'schema') {
    contextDismissed.value = true
    emit('create-schema')
    return
  }
  if (props.mode === 'office' && kind === 'table') {
    contextDismissed.value = false
    emit('create-table')
    return
  }
  if (props.collapsed && kind === 'pre') emit('expand')
  if (props.mode === 'office' && props.contextInvalid) return
  if (props.mode === 'office' && kind === 'link') {
    openLinkModal()
    return
  }
  contextDismissed.value = !['row-before', 'row-after', 'column-before', 'column-after'].includes(kind)
  if (props.mode === 'office') {
    emit('before-command', kind)
    richFmt(kind)
    emit('command', kind)
  } else {
    markdownFmt(kind)
  }
}

function isActive(name, attributes) {
  return props.mode === 'office' && props.editor?.isActive(name, attributes)
}

function isAlignment(value) {
  if (props.mode === 'markdown') {
    const el = getTarget()
    if (!el) return false
    const lineStart = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1
    const nextNewline = el.value.indexOf('\n', el.selectionEnd)
    const lineEnd = nextNewline === -1 ? el.value.length : nextNewline
    const line = el.value.slice(lineStart, lineEnd)
    return line.includes(`text-align: ${value}`) || line.includes(`text-align:${value}`)
  }
  return props.mode === 'office' && (
    props.editor?.isActive('paragraph', { textAlign: value }) ||
    props.editor?.isActive('heading', { textAlign: value })
  )
}
</script>

<template>
  <div class="format-toolbar" :class="{ 'is-collapsed': collapsed }">
    <div class="format-bar format-bar-main" @mousedown="preserveSelection">
      <div class="tool-group">
        <button
          class="btn btn-chip tool-button"
          :class="{ 'btn-active': fontOpen }"
          type="button"
          :title="t('format.fontTitle')"
          :aria-expanded="fontOpen"
          @mousedown.prevent
          @click="toggleMenu('font')"
        ><MaterialIcon name="text_fields" /><span class="tool-label">{{ t('format.font') }}</span><MaterialIcon class="sb-caret" name="expand_more" /></button>
        <Transition name="context-expand">
          <div v-if="fontOpen" class="format-context-panel context-panel">
            <label class="code-language-field">
              <span>{{ t('format.font') }}</span>
              <select v-model="state.styles.fontFamily" class="format-select format-font-select" :title="t('format.documentFont')">
                <option v-for="font in FONT_OPTIONS" :key="font.value" :value="font.value">{{ t(font.labelKey) }}</option>
              </select>
            </label>
            <label class="code-language-field">
              <span>{{ t('format.textSize') }}</span>
              <select :value="currentFontSize" class="format-select format-size-select" :title="t('format.selectedTextSize')" @change="applyFontSize">
                <option value="">{{ t('format.documentDefault') }}</option>
                <option v-for="size in FONT_SIZES" :key="size" :value="`${size}pt`">{{ size }} pt</option>
              </select>
            </label>
            <label class="code-language-field">
              <span>{{ t('format.spacing') }}</span>
              <select v-model.number="state.styles.lineHeight" class="format-select format-size-select" :title="t('format.lineHeight')">
                <option v-for="lineHeight in LINE_HEIGHTS" :key="lineHeight" :value="lineHeight">×{{ lineHeight }}</option>
              </select>
            </label>
            <ColorPalette
              v-if="mode === 'office'"
              :label="t('format.textColor')"
              :default-label="t('format.defaultBlack')"
              :value="currentTextColor"
              :colors="textColorOptions"
              @select="applyTextColor"
            />
            <ColorPalette
              v-if="mode === 'office'"
              :label="t('format.highlight')"
              :default-label="t('format.defaultNone')"
              :value="currentHighlightColor"
              :colors="highlightColorOptions"
              custom-fallback="#ffeb3b"
              show-labels
              @select="applyHighlight"
            />
          </div>
        </Transition>
      </div>

      <div class="tool-group icon-row alignment-icon-row" role="group" :aria-label="t('format.alignment')">
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isAlignment('left') }" type="button" :title="t('format.alignLeft')" :aria-label="t('format.alignLeft')" :aria-pressed="isAlignment('left')" @click="fmt('align-left')"><MaterialIcon name="format_align_left" /></button>
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isAlignment('center') }" type="button" :title="t('format.center')" :aria-label="t('format.center')" :aria-pressed="isAlignment('center')" @click="fmt('align-center')"><MaterialIcon name="format_align_center" /></button>
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isAlignment('right') }" type="button" :title="t('format.alignRight')" :aria-label="t('format.alignRight')" :aria-pressed="isAlignment('right')" @click="fmt('align-right')"><MaterialIcon name="format_align_right" /></button>
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isAlignment('justify') }" type="button" :title="t('format.justify')" :aria-label="t('format.justify')" :aria-pressed="isAlignment('justify')" @click="fmt('align-justify')"><MaterialIcon name="format_align_justify" /></button>
      </div>

      <span class="format-sep" />
      <div class="tool-group icon-row inline-style-icon-row" role="group" :aria-label="t('format.textStyles')">
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isActive('bold') }" type="button" :title="t('format.bold')" :aria-label="t('format.bold')" :aria-pressed="isActive('bold')" @click="fmt('bold')"><MaterialIcon name="format_bold" /></button>
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isActive('italic') }" type="button" :title="t('format.italic')" :aria-label="t('format.italic')" :aria-pressed="isActive('italic')" @click="fmt('italic')"><MaterialIcon name="format_italic" /></button>
        <button v-if="mode === 'office'" class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isActive('underline') }" type="button" :title="t('format.underline')" :aria-label="t('format.underline')" :aria-pressed="isActive('underline')" @click="fmt('underline')"><MaterialIcon name="format_underlined" /></button>
        <button class="btn btn-icon tool-icon-button" :class="{ 'btn-active': isActive('strike') }" type="button" :title="t('format.strikethrough')" :aria-label="t('format.strikethrough')" :aria-pressed="isActive('strike')" @click="fmt('strike')"><MaterialIcon name="strikethrough_s" /></button>
      </div>
      <span class="format-sep" />

      <div class="tool-group">
        <button
          class="btn btn-chip tool-button"
          :class="{ 'btn-active': titleOpen }"
          type="button"
          :title="t('format.chooseTitle')"
          :aria-expanded="titleOpen"
          @mousedown.prevent
          @click="toggleMenu('title')"
        ><MaterialIcon name="title" /><span class="tool-label">{{ t('format.title') }}</span><MaterialIcon class="sb-caret" name="expand_more" /></button>
        <Transition name="context-expand">
          <div v-if="titleOpen" class="format-context-panel context-panel">
            <div class="title-options">
              <button v-for="level in 6" :key="level" class="btn btn-chip" :class="{ 'btn-active': isActive('heading', { level }) }" type="button" :title="t('format.heading', { level })" @click="fmt(`h${level}`)">H{{ level }}</button>
            </div>
          </div>
        </Transition>
      </div>

      <span class="format-sep" />
      <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('bulletList') }" type="button" :title="t('format.bulletList')" @click="fmt('ul')"><MaterialIcon name="format_list_bulleted" /><span class="tool-label">{{ t('format.bullets') }}</span></button>
      <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('orderedList') }" type="button" :title="t('format.orderedList')" @click="fmt('ol')"><MaterialIcon name="format_list_numbered" /><span class="tool-label">{{ t('format.numbered') }}</span></button>
      <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('blockquote') }" type="button" :title="t('format.quote')" @click="fmt('quote')"><MaterialIcon name="format_quote" /><span class="tool-label">{{ t('format.quote') }}</span></button>
      <span class="format-sep" />
      <div class="tool-group page-tools" role="group" :aria-label="t('format.rulesAndPageBreaks')">
        <button class="btn btn-chip tool-button" type="button" :title="t('format.horizontalRule')" @click="fmt('hr')"><MaterialIcon name="horizontal_rule" /><span class="tool-label">{{ t('format.rule') }}</span></button>
        <button class="btn btn-chip tool-button" type="button" :title="t('format.nextPageBreak')" @click="fmt('pagebreak')"><MaterialIcon name="vertical_align_bottom" /><span class="tool-label">{{ t('format.nextPageBreak') }}</span></button>
      </div>
      <span class="format-sep" />
      <div class="tool-group insert-tools" role="group" :aria-label="t('format.insertion')">
        <div class="tool-group table-tool">
          <button class="btn btn-chip tool-button" type="button" :title="t('format.table')" @click="fmt('table')"><MaterialIcon name="table_chart" /><span class="tool-label">{{ t('format.table') }}</span></button>
          <Transition name="context-expand">
            <div v-if="showTableContext" class="format-context-panel context-panel table-context-options">
              <button class="btn btn-chip" type="button" :title="t('format.addRowBefore')" @click="fmt('row-before')">{{ t('format.rowBefore') }}</button>
              <button class="btn btn-chip" type="button" :title="t('format.addRowAfter')" @click="fmt('row-after')">{{ t('format.rowAfter') }}</button>
              <button class="btn btn-chip" type="button" :title="t('format.addColumnBefore')" @click="fmt('column-before')">{{ t('format.columnBefore') }}</button>
              <button class="btn btn-chip" type="button" :title="t('format.addColumnAfter')" @click="fmt('column-after')">{{ t('format.columnAfter') }}</button>
            </div>
          </Transition>
        </div>

        <button v-if="mode === 'office'" class="btn btn-chip tool-button" type="button" :title="t('format.insertImage')" @click="fmt('image')"><MaterialIcon name="image" /><span class="tool-label">{{ t('format.image') }}</span></button>
        <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('link') }" type="button" :title="t('format.link')" @click="fmt('link')"><MaterialIcon name="link" /><span class="tool-label">{{ t('format.link') }}</span></button>
        <button class="btn btn-chip tool-button" type="button" :title="t('format.createSchema')" @click="fmt('schema')"><MaterialIcon name="account_tree" /><span class="tool-label">{{ t('format.schemas') }}</span></button>
        <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('code') }" type="button" :title="t('format.inlineCode')" @click="fmt('code')"><MaterialIcon name="code" /><span class="tool-label">{{ t('format.code') }}</span></button>

        <button class="btn btn-chip tool-button" :class="{ 'btn-active': isActive('codeBlock') }" type="button" :title="t('format.codeBlock')" @click="fmt('pre')"><MaterialIcon name="data_object" /><span class="tool-label">{{ t('format.codeBlock') }}</span></button>
      </div>
    </div>
    <LinkModal
      v-if="linkOpen"
      :editor="editor"
      :initial-href="linkInitialHref"
      :has-link="linkHasLink"
      @close="linkOpen = false"
      @saved="linkChanged"
      @deleted="linkChanged"
    />
  </div>
</template>
