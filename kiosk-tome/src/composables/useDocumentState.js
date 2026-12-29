import { computed, reactive, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'
import { onLanguageChange, SUPPORTED_LANGUAGES, translate } from '../utils/traduction'

const STORAGE_KEY = 'kiosk-tome:state:v3'

export const FONT_OPTIONS = [
  { label: 'Inter (sans-serif)', labelKey: 'fonts.inter', value: "'Inter', -apple-system, 'Segoe UI', Roboto, sans-serif", pdf: 'inter' },
  { label: 'Lora (serif)', labelKey: 'fonts.lora', value: "'Lora', Georgia, 'Times New Roman', serif", pdf: 'lora' },
  { label: 'Georgia (serif)', labelKey: 'fonts.georgia', value: "Georgia, 'Times New Roman', serif", pdf: 'gelasio' },
  { label: 'Times New Roman (serif)', labelKey: 'fonts.timesNewRoman', value: "'Times New Roman', Times, serif", pdf: 'tinos' },
  { label: 'JetBrains Mono', labelKey: 'fonts.jetBrainsMono', value: "'JetBrains Mono', 'Courier New', Courier, monospace", pdf: 'jetbrains-mono' },
]

export const PRESETS = {
  sobre: {
    label: 'Sobre',
    labelKey: 'presets.sobre',
    styles: {
      fontFamily: FONT_OPTIONS[0].value,
      fontSizePt: 11,
      lineHeight: 1.5,
      paragraphGap: '0.6em',
      headingScale: 1.15,
      marginMm: 18,
    },
  },
  rapport: {
    label: 'Rapport',
    labelKey: 'presets.rapport',
    styles: {
      fontFamily: FONT_OPTIONS[1].value,
      fontSizePt: 11.5,
      lineHeight: 1.6,
      paragraphGap: '0.8em',
      headingScale: 1.2,
      marginMm: 22,
    },
  },
  technique: {
    label: 'Technique',
    labelKey: 'presets.technique',
    styles: {
      fontFamily: FONT_OPTIONS[0].value,
      fontSizePt: 10,
      lineHeight: 1.45,
      paragraphGap: '0.5em',
      headingScale: 1.1,
      marginMm: 15,
    },
  },
  notes: {
    label: 'Notes',
    labelKey: 'presets.notes',
    styles: {
      fontFamily: FONT_OPTIONS[0].value,
      fontSizePt: 9.5,
      lineHeight: 1.35,
      paragraphGap: '0.4em',
      headingScale: 1.05,
      marginMm: 12,
    },
  },
}

const DEFAULT_MD = `# Markdown → PDF

Bienvenue dans votre éditeur. Ce document de démonstration présente les
possibilités de l'outil : importez votre propre \`.md\`, ou modifiez celui-ci
directement.

## 1. Mise en forme

Du **gras**, de l'*italique*, du \`code\`, du ~~barré~~, et même des
[liens](https://example.com). Les listes fonctionnent aussi :

1. Importez un fichier Markdown
2. Ajustez la mise en page à droite
3. Exportez un PDF propre

## 2. Sommaire et pagination

Le sommaire est généré à partir des titres (niveaux 1 à 3 configurables),
avec les numéros de page calculés automatiquement. Pour forcer un saut de
page, écrivez une ligne contenant uniquement :

\`\`\`
=== pagebreak ===
\`\`\`

=== pagebreak ===

## 3. Tableaux et citations

| Fonction | État |
| --- | --- |
| Sommaire paginé | OK |
| En-têtes / pieds de page | OK |
| Diagrammes Mermaid | OK |

> Un document propre, un PDF net, du texte sélectionnable.

## 4. Code

\`\`\`js
export function convert(markdown, options) {
  const pages = paginate(render(markdown), options)
  return pages
}
\`\`\`

\`\`\`mermaid
flowchart LR
  MD[Markdown] --> R[Rendu HTML]
  R --> P[Paged.js]
  P --> PDF[Impression PDF]
\`\`\`
`

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight(str, lang) {
    if (lang === 'mermaid') {
      return `<div class="mermaid">${md.utils.escapeHtml(str)}</div>`
    }
    const languageClass = lang ? ` class="language-${md.utils.escapeHtml(lang)}"` : ''
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code${languageClass}>${hljs.highlight(str, { language: lang }).value}</code></pre>`
      } catch {
        // langue inconnue : fallback ci-dessous
      }
    }
    return `<pre class="hljs"><code${languageClass}>${md.utils.escapeHtml(str)}</code></pre>`
  },
})

// Markdown-It enveloppe habituellement le résultat de highlight dans
// <pre><code>. Un diagramme Mermaid doit plutôt produire un div autonome :
// l’imbrication HTML invalide empêchait son affichage dans les aperçus.
const defaultFenceRenderer = md.renderer.rules.fence
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const language = token.info.trim().split(/\s+/)[0]
  if (language === 'mermaid') {
    return `<div class="mermaid">${md.utils.escapeHtml(token.content)}</div>\n`
  }
  return defaultFenceRenderer(tokens, idx, options, env, self)
}

function slugify(text, seen) {
  let base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  if (!base) base = 'section'
  // Un id ne doit pas commencer par un chiffre : sélecteur CSS invalide
  // (Paged.js résout les liens du sommaire via querySelector).
  if (!/^[a-z]/.test(base)) base = `s-${base}`
  const count = seen.get(base) ?? 0
  seen.set(base, count + 1)
  return count === 0 ? base : `${base}-${count + 1}`
}

// Ligne "=== pagebreak ===" (ou <<<pagebreak>>>) -> saut de page explicite,
// mais jamais à l'intérieur d'un bloc de code fenced.
function preprocessPageBreaks(source) {
  let fence = null
  return source.split('\n').map((line) => {
    const fenceMatch = line.match(/^[ \t]*(`{3,}|~{3,})(.*)$/)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      const length = fenceMatch[1].length
      const rest = fenceMatch[2]
      if (!fence) {
        fence = { marker, length }
      } else if (marker === fence.marker && length >= fence.length && !rest.trim()) {
        fence = null
      }
      return line
    }
    if (fence) return line
    const pageBreak = line.replace(
      /^[ \t]*(?:={3,}|<<<)\s*pagebreak\s*(?:={3,}|>>>)[ \t]*$/i,
      '<p class="page-break-spacer"><br></p>\n<div class="page-break"></div>'
    )
    if (pageBreak !== line) return pageBreak
    return line.replace(
      /^[ \t]*(?:={3,}|<<<)\s*sommaire\s*(?:={3,}|>>>)[ \t]*$/i,
      '<div class="toc-marker" data-toc-marker="true"></div>'
    )
  }).join('\n')
}

function headingText(token) {
  return (token?.children ?? []).map((child) => {
    if (['text', 'code_inline', 'image'].includes(child.type)) return child.content ?? ''
    if (child.type === 'softbreak' || child.type === 'hardbreak') return ' '
    return ''
  }).join('')
}

function extractHeadings(source) {
  const tokens = md.parse(source, {})
  const seen = new Map()
  const headings = []
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].type !== 'heading_open') continue
    const level = Number(tokens[i].tag.slice(1))
    const text = headingText(tokens[i + 1]).trim()
    if (level >= 1 && level <= 3 && text) {
      headings.push({ level, text, id: slugify(text, seen) })
    }
  }
  return headings
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const saved = loadState()

function defaultTocTitle(language) {
  return translate('document.tocTitle', {}, language)
}

const defaultStyles = {
  preset: 'sobre',
  fontFamily: FONT_OPTIONS[0].value,
  fontSizePt: 11,
  lineHeight: 1.5,
  paragraphGap: '0.6em',
  headingScale: 1.15,
  pageFormat: 'a4',
  marginMm: 18,
  showToc: true,
  tocTitle: defaultTocTitle(),
  tocDepth: 3,
  showPageNumber: true,
  hideHeaderOnFirstPage: false,
  hideFooterOnFirstPage: false,
  headerLeft: '',
  headerCenter: '',
  headerRight: '',
  footerLeft: '',
  footerCenter: '',
  footerRight: '',
}

const state = reactive({
  activeTab: ['markdown', 'office', 'reading'].includes(saved?.activeTab) ? saved.activeTab : 'office',
  markdown: saved?.markdown ?? DEFAULT_MD,
  zoom: saved?.zoom ?? 100,
  isExporting: false,
  pagedBusy: false,
  pagedError: '',
  styles: {
    ...defaultStyles,
    ...saved?.styles,
    // Une sauvegarde peut contenir le titre par défaut dans l’autre langue.
    // Le remplacer ici ne touche pas à un titre personnalisé par l’utilisateur.
    ...(saved?.styles?.tocTitle &&
    saved.styles.tocTitle !== defaultStyles.tocTitle &&
    Object.keys(SUPPORTED_LANGUAGES).some((language) =>
      saved.styles.tocTitle === defaultTocTitle(language)
    )
      ? { tocTitle: defaultStyles.tocTitle }
      : {}),
    // ancienne valeur par défaut injectée dans les sauvegardes : on la retire
    ...(saved?.styles?.headerLeft === 'kiosk-tome' ? { headerLeft: '' } : {}),
  },
})

onLanguageChange((language, previousLanguage) => {
  const previousDefault = defaultTocTitle(previousLanguage)
  if (state.styles.tocTitle === previousDefault) {
    state.styles.tocTitle = defaultTocTitle(language)
  }
})

// Historique partagé par les éditions Markdown et TipTap.
// Les changements rapprochés forment une seule étape d'annulation.
const history = reactive({ past: [], future: [] })
const canUndo = computed(() => history.past.length > 0)
const canRedo = computed(() => history.future.length > 0)
let applyingHistory = false
let lastHistoryChange = 0

watch(
  () => state.markdown,
  (value, previous) => {
    if (applyingHistory || value === previous) return
    const now = Date.now()
    if (!history.past.length || now - lastHistoryChange > 500) {
      history.past.push(previous)
      if (history.past.length > 100) history.past.shift()
    }
    history.future = []
    lastHistoryChange = now
  },
  { flush: 'sync' }
)

function undo() {
  if (!history.past.length) return
  const current = state.markdown
  const previous = history.past.pop()
  history.future.push(current)
  applyingHistory = true
  state.markdown = previous
  applyingHistory = false
  lastHistoryChange = 0
}

function redo() {
  if (!history.future.length) return
  const current = state.markdown
  const next = history.future.pop()
  history.past.push(current)
  applyingHistory = true
  state.markdown = next
  applyingHistory = false
  lastHistoryChange = 0
}

watch(
  state,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      // quota dépassé ou stockage indisponible : on ignore
    }
  },
  { deep: true }
)

export function useDocumentState() {
  const toc = computed(() => {
    const headings = extractHeadings(state.markdown)
    return headings.filter((h) => h.level <= state.styles.tocDepth)
  })

  const renderedHtml = computed(() => {
    const source = preprocessPageBreaks(state.markdown)
    const tokens = md.parse(source, {})
    const seen = new Map()
    for (let i = 0; i < tokens.length; i += 1) {
      if (tokens[i].type === 'heading_open') {
        const text = headingText(tokens[i + 1]).trim()
        if (text) tokens[i].attrSet('id', slugify(text, seen))
      }
    }
    const raw = md.renderer.render(tokens, md.options, {})
    return DOMPurify.sanitize(raw, {
      ADD_TAGS: ['mark'],
      ADD_ATTR: ['class', 'id', 'style', 'data-page-break', 'data-mermaid-source', 'data-toc-marker', 'data-color'],
    })
  })

  async function importDocumentFile(file) {
    if (!file) return ''
    const isOdt = file.name?.toLowerCase().endsWith('.odt') ||
      file.type === 'application/vnd.oasis.opendocument.text'
    let markdown
    if (isOdt) {
      const { importOdt } = await import('../utils/odt')
      markdown = await importOdt(file)
    } else {
      markdown = await file.text()
    }
    state.markdown = markdown
    return markdown
  }

  function importMarkdownFile(file) {
    return importDocumentFile(file)
  }

  function newDocument() {
    state.markdown = ''
  }

  function applyPreset(id) {
    const preset = PRESETS[id]
    if (!preset) return
    Object.assign(state.styles, preset.styles)
    state.styles.preset = id
  }

  function resetStyles() {
    Object.assign(state.styles, defaultStyles, { tocTitle: defaultTocTitle() })
  }

  return {
    state,
    toc,
    renderedHtml,
    importMarkdownFile,
    importDocumentFile,
    newDocument,
    applyPreset,
    resetStyles,
    canUndo,
    canRedo,
    undo,
    redo,
  }
}
