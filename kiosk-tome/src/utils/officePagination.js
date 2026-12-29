export const PX_PER_MM = 96 / 25.4
const A4_WIDTH_MM = 210
const A4_HEIGHT_MM = 297
const LETTER_WIDTH_MM = 216
const LETTER_HEIGHT_MM = 279.4
const PT_TO_MM = 25.4 / 72
const EPSILON = 0.5

export function getPageGeometry(styles) {
  const parsedMargin = Number(styles?.marginMm)
  const marginMm = Math.min(40, Math.max(8, Number.isFinite(parsedMargin) ? parsedMargin : 18))
  const isLetter = styles?.pageFormat === 'letter'
  const pageWidthMm = isLetter ? LETTER_WIDTH_MM : A4_WIDTH_MM
  const pageHeightMm = isLetter ? LETTER_HEIGHT_MM : A4_HEIGHT_MM
  const contentHeightMm = Math.max(1, pageHeightMm - marginMm * 2)
  return {
    marginMm,
    pageWidthMm,
    pageHeightMm,
    contentHeightMm,
    contentHeightPx: contentHeightMm * PX_PER_MM,
    headerOffsetMm: Math.max(2 * PT_TO_MM, marginMm * 0.2),
    footerOffsetMm: Math.max(2 * PT_TO_MM, marginMm - 18 * PT_TO_MM),
  }
}

function relativeRect(rect, editorRect, zoomScale) {
  return {
    top: (rect.top - editorRect.top) / zoomScale,
    bottom: (rect.bottom - editorRect.top) / zoomScale,
    left: (rect.left - editorRect.left) / zoomScale,
    height: rect.height / zoomScale,
  }
}

function blockRect(block, editorRect, zoomScale) {
  const rect = block.getBoundingClientRect()
  if (!rect.width && !rect.height) return null
  return relativeRect(rect, editorRect, zoomScale)
}

function isAtomicBlock(block) {
  return block.matches('img, table, pre, hr, .image-node, .mermaid-node') ||
    !!block.querySelector('img, video, iframe')
}

function sameLine(first, second) {
  const overlap = Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top)
  return Math.abs(first.top - second.top) <= 1 ||
    overlap > Math.min(first.height, second.height) * 0.5
}

function mergeLineRects(rects) {
  const sorted = [...rects].sort((first, second) => first.top - second.top || first.left - second.left)
  const merged = []
  for (const rect of sorted) {
    const previous = merged[merged.length - 1]
    if (previous && sameLine(previous, rect)) {
      previous.top = Math.min(previous.top, rect.top)
      previous.bottom = Math.max(previous.bottom, rect.bottom)
      previous.left = Math.min(previous.left, rect.left)
      previous.height = previous.bottom - previous.top
    } else {
      merged.push({ ...rect })
    }
  }
  return merged
}

function textLineRects(block, editorRect, zoomScale) {
  const rects = []
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    if (!node.nodeValue?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      if (!rect.width && !rect.height) continue
      rects.push(relativeRect(rect, editorRect, zoomScale))
    }
  }
  return mergeLineRects(rects)
}

function collectUnits(editorElement, editorRect, zoomScale) {
  const units = []
  for (const block of editorElement.children) {
    if (block.classList.contains('page-break')) {
      const rect = blockRect(block, editorRect, zoomScale)
      if (rect) units.push({ type: 'manual', ...rect })
      continue
    }
    if (block.classList.contains('page-break-spacer')) continue

    if (isAtomicBlock(block)) {
      const rect = blockRect(block, editorRect, zoomScale)
      if (rect) units.push({ type: 'content', atomic: true, ...rect })
      continue
    }

    const lines = textLineRects(block, editorRect, zoomScale)
    if (lines.length) {
      for (const line of lines) units.push({ type: 'content', atomic: false, ...line })
      continue
    }

    // Un paragraphe vide ou un élément sans texte occupe encore de la place.
    const rect = blockRect(block, editorRect, zoomScale)
    if (rect) units.push({ type: 'content', atomic: false, ...rect })
  }
  return units
}

/**
 * Pagination géométrique de la feuille Office.
 *
 * La hauteur utile est celle d'une page A4 moins ses marges, convertie en px
 * CSS. Les rectangles de lignes proviennent du DOM TipTap : la police, l'interligne,
 * les marges de paragraphes et le zoom sont donc pris en compte sans reconvertir
 * le texte Markdown en une autre mise en page.
 */
export function calculateOfficePagination({ editorElement, containerElement, styles, zoom = 100 }) {
  if (!editorElement || !containerElement) return { pageCount: 1, markers: [] }

  const editorRect = editorElement.getBoundingClientRect()
  const measuredScale = editorElement.offsetWidth ? editorRect.width / editorElement.offsetWidth : 1
  const zoomScale = Number.isFinite(measuredScale) && measuredScale > 0
    ? measuredScale
    : Number(zoom) / 100 || 1
  const containerRect = containerElement.getBoundingClientRect()
  const editorOffset = (editorRect.top - containerRect.top) / zoomScale
  const geometry = getPageGeometry(styles)
  const contentHeight = geometry.contentHeightPx
  const units = collectUnits(editorElement, editorRect, zoomScale)
  const markers = []

  let page = 1
  let pageStart = 0
  let pageEnd = contentHeight
  let hasContent = false
  let afterManualBreak = false

  function startAutomaticPage(top) {
    page += 1
    pageStart = top
    pageEnd = top + contentHeight
    hasContent = false
    markers.push({ page, manual: false, top })
  }

  for (const unit of units) {
    if (unit.type === 'manual') {
      // Le cadre manuel est déjà dans le flux TipTap ; seule la page change.
      page += 1
      pageStart = null
      pageEnd = null
      hasContent = false
      afterManualBreak = true
      continue
    }

    if (afterManualBreak || pageStart === null) {
      pageStart = unit.top
      pageEnd = pageStart + contentHeight
      hasContent = false
      afterManualBreak = false
    }

    if (unit.bottom > pageEnd + EPSILON && hasContent) {
      startAutomaticPage(unit.top)
    }

    // Une ligne normale est déplacée entière. Un bloc plus haut qu'une page
    // est fractionné aux limites géométriques pour ne pas bloquer le calcul.
    while (unit.bottom > pageEnd + EPSILON) {
      if (!hasContent && unit.height <= contentHeight) {
        startAutomaticPage(unit.top)
        continue
      }
      const splitTop = Math.max(pageStart, pageEnd)
      if (splitTop <= pageStart + EPSILON) {
        startAutomaticPage(unit.top)
        continue
      }
      page += 1
      pageStart = splitTop
      pageEnd = splitTop + contentHeight
      hasContent = false
      markers.push({ page, manual: false, top: splitTop })
    }
    hasContent = true
  }

  return {
    pageCount: Math.max(page, 1),
    markers: markers.map((marker) => ({
      ...marker,
      top: editorOffset + marker.top,
    })),
  }
}
