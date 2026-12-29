import { translate } from './traduction'

// Construction du HTML de document et du CSS paginé pour Paged.js.
// Paged.js analyse le CSS passé en stylesheet : tout y est écrit en valeurs
// littérales (pas de var()) pour éviter les limites de son parseur.

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c])
}

function cssString(value) {
  const text = String(value ?? '')
  return `"${text
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\d ')
    .replace(/\n/g, '\\a ')}"`
}

export function buildTocHtml(toc, styles) {
  if (!styles.showToc || !toc.length) return ''
  const items = toc
    .map(
      (h) =>
        `<li class="lvl-${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`
    )
    .join('\n')
  return `<nav class="doc-toc" data-pagination-generated="toc"><h2>${escapeHtml(styles.tocTitle || translate('pagedRender.tocTitle'))}</h2><ul>${items}</ul></nav>`
}

// Le marqueur du sommaire est remplacé par son rendu pendant la pagination.
// Sans marqueur, on conserve l'ancien emplacement après le premier H1 pour
// les documents créés avant l'ajout du placement libre.
// Les <hr> sont remplacés par une div : Paged.js échoue à paginer les <hr>
// vides qui tombent en limite de page (« Unable to layout item »).
export function assembleDocContent({ renderedHtml, tocHtml }) {
  let body = renderedHtml.replace(/<hr\b[^>]*\/?>/gi, '<div class="hr-rule"></div>')
  const markerPattern = /<div\b[^>]*\bclass="[^"]*\btoc-marker\b[^"]*"[^>]*>\s*<\/div>/gi
  const hasTocMarker = markerPattern.test(body)
  markerPattern.lastIndex = 0
  body = body.replace(markerPattern, () => tocHtml || '')
  if (tocHtml && !hasTocMarker) {
    const closeH1 = /<\/h1\s*>/i.exec(body)
    body = closeH1
      ? body.slice(0, closeH1.index + closeH1[0].length) + tocHtml + body.slice(closeH1.index + closeH1[0].length)
      : tocHtml + body
  }
  return `<section class="doc">\n${body}\n</section>`
}

function num(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function buildDocCss(styles, { pageRules = true } = {}) {
  const s = styles
  const font = s.fontFamily
  const baseSize = num(s.fontSizePt, 11)
  const lineHeight = num(s.lineHeight, 1.5)
  const hs = num(s.headingScale, 1.15)
  const pageMargin = num(s.marginMm, 18)
  const size = s.pageFormat === 'letter' ? 'letter' : 'A4'

  const bottomRight = s.showPageNumber
    ? `'${translate('pagedRender.pageNumber', {
        page: "' counter(page) '",
        pages: "' counter(pages)",
      })}`
    : cssString(s.footerRight)

  const firstPageOverrides = []
  if (s.hideHeaderOnFirstPage) {
    // content: "" plutôt que none : mieux géré par le parseur Paged.js
    firstPageOverrides.push('@top-left { content: "" }', '@top-center { content: "" }', '@top-right { content: "" }')
  }
  if (s.hideFooterOnFirstPage) {
    firstPageOverrides.push('@bottom-left { content: "" }', '@bottom-center { content: "" }', '@bottom-right { content: "" }')
  }
  const firstPage = firstPageOverrides.length
    ? `@page :first { ${firstPageOverrides.join(' ')} }`
    : ''

  const h = (baseEm) => `calc(${(baseEm * hs).toFixed(3)}em)`

  const pageCss = pageRules
    ? `
@page {
  size: ${size};
  margin: ${pageMargin}mm;
  @top-left { content: ${cssString(s.headerLeft)}; }
  @top-center { content: ${cssString(s.headerCenter)}; }
  @top-right { content: ${cssString(s.headerRight)}; }
  @bottom-left { content: ${cssString(s.footerLeft)}; }
  @bottom-center { content: ${cssString(s.footerCenter)}; }
  @bottom-right { content: ${bottomRight}; }
}
${firstPage}
`
    : ''

  return `${pageCss}
.doc {
  font-family: ${font};
  font-size: ${baseSize}pt;
  line-height: ${lineHeight};
  color: #1f2328;
  text-align: left;
  hyphens: auto;
}

.doc p { margin: 0 0 ${s.paragraphGap || '0.6em'}; }

.doc h1, .doc h2, .doc h3, .doc h4, .doc h5, .doc h6 {
  font-weight: 700;
  line-height: 1.25;
  margin: 1.4em 0 0.5em;
  break-after: avoid;
  page-break-after: avoid;
}

.doc h1 { font-size: ${h(1.9)}; margin-top: 0; border-bottom: 1px solid #d8dee4; padding-bottom: 0.25em; }
.doc h2 { font-size: ${h(1.45)}; border-bottom: 1px solid #eaeef2; padding-bottom: 0.2em; }
.doc h3 { font-size: ${h(1.2)}; }
.doc h4 { font-size: ${h(1.05)}; }
.doc h5 { font-size: ${h(0.95)}; }
.doc h6 { font-size: ${h(0.9)}; color: #57606a; }

.doc a { color: #0969da; text-decoration: none; }

.doc ul, .doc ol { margin: 0 0 ${s.paragraphGap || '0.6em'}; padding-left: 1.6em; }
.doc li { margin: 0.15em 0; }

.doc blockquote {
  margin: 0 0 ${s.paragraphGap || '0.6em'};
  padding: 0.4em 1em;
  border-left: 4px solid #d0d7de;
  color: #57606a;
  background: #f6f8fa;
}

.doc hr {
  border: none;
  border-top: 1px solid #d8dee4;
  margin: 1.6em 0;
}

.doc .hr-rule {
  border-top: 1px solid #d8dee4;
  margin: 1.6em 0;
}

.doc .page-break { break-before: page; page-break-before: always; }

.doc img { max-width: 100%; height: auto; }

.doc pre {
  background: #f6f8fa;
  border: 1px solid #e1e4e8;
  border-radius: 4px;
  padding: 0.7em 0.9em;
  font-size: 0.85em;
  line-height: 1.45;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  word-break: normal;
  tab-size: 4;
  break-inside: avoid;
  page-break-inside: avoid;
}

.doc code {
  font-family: 'JetBrains Mono', 'Courier New', Courier, monospace;
  font-size: 0.88em;
  background: #f0f2f4;
  border-radius: 3px;
  padding: 0.1em 0.3em;
}

.doc pre code {
  display: block;
  background: none;
  padding: 0;
  font-size: 1em;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 4;
}

.doc table {
  border-collapse: collapse;
  width: 100%;
  margin: 0 0 ${s.paragraphGap || '0.6em'};
  font-size: 0.95em;
  break-inside: avoid;
  page-break-inside: avoid;
}

.doc th, .doc td {
  border: 1px solid #d0d7de;
  padding: 0.35em 0.7em;
  text-align: left;
}

.doc th { background: #f6f8fa; font-weight: 700; }

.doc .mermaid { text-align: center; margin: 0 0 ${s.paragraphGap || '0.6em'}; break-inside: avoid; }
.doc .mermaid svg { max-width: 100%; height: auto; }

.doc-toc {
  margin: 0 0 1.8em;
  padding-bottom: 0.8em;
  border-bottom: 1px solid #d8dee4;
}

.doc-toc h2 {
  font-size: ${h(1.2)};
  margin: 0 0 0.6em;
  border: none;
  padding: 0;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.doc-toc ul { list-style: none; margin: 0; padding: 0; }
.doc-toc li { margin: 0.28em 0; }
.doc-toc li.lvl-2 { padding-left: 1.3em; }
.doc-toc li.lvl-3 { padding-left: 2.6em; }

.doc-toc a { display: flex; align-items: baseline; gap: 6px; color: inherit; }
.doc-toc a::after {
  content: target-counter(attr(href), page);
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  color: #57606a;
}
`.trim()
}

function splitLongTextNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const textNodes = []
  let node
  while ((node = walker.nextNode())) textNodes.push(node)
  for (const textNode of textNodes) {
    const text = textNode.nodeValue ?? ''
    if (text.length < 500 || textNode.parentElement?.closest('pre, code, script, style, textarea')) continue
    const fragment = document.createDocumentFragment()
    for (let offset = 0; offset < text.length; offset += 200) {
      const span = document.createElement('span')
      span.textContent = text.slice(offset, offset + 200)
      fragment.appendChild(span)
    }
    textNode.replaceWith(fragment)
  }
}

function prepareContent(content) {
  if (typeof content !== 'string') return content
  const template = document.createElement('template')
  template.innerHTML = content
  splitLongTextNodes(template.content)
  return template.innerHTML
}

export async function renderPaged({ content, css, container }) {
  const { Previewer } = await import('pagedjs')
  const cssUrl = URL.createObjectURL(new Blob([css], { type: 'text/css' }))
  // Previewer neuf à chaque rendu : réutiliser une instance ré-enregistre les
  // handlers CSS de Paged.js sur le même Polisher et corrompt l'AST au 2e rendu
  // (« item doesn't belong to list »).
  const previewer = new Previewer()
  const temporaryContainer = document.createElement('div')
  temporaryContainer.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;'
  temporaryContainer.style.width = `${container.clientWidth || 800}px`
  document.body.appendChild(temporaryContainer)
  try {
    const result = await previewer.preview(prepareContent(content), [cssUrl], temporaryContainer)
    container.replaceChildren(...Array.from(temporaryContainer.childNodes))
    return result
  } finally {
    temporaryContainer.remove()
    URL.revokeObjectURL(cssUrl)
  }
}
