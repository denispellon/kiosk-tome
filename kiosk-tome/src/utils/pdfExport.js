// Export PDF réel (téléchargement direct, sans dialogue d'impression) via
// pdfmake : PDF vectoriel, texte sélectionnable, en-têtes/pieds, pagination
// et sommaire avec numéros de page.
import { FONT_OPTIONS } from '../composables/useDocumentState'
import { convertMermaidToImages } from './mermaid'
import { getPageGeometry } from './officePagination'
import { translate } from './traduction'

const MM_TO_PT = 72 / 25.4

let pdfMakePromise = null

function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts'),
    ]).then(([pm, vfsMod]) => {
      const pdfMake = pm.default ?? pm
      const vfs =
        vfsMod?.default?.pdfMake?.vfs ?? vfsMod?.pdfMake?.vfs ?? vfsMod?.default ?? vfsMod
      // pdfmake 0.3 : les polices passent par addVirtualFileSystem(),
      // l'assignation pdfMake.vfs = ... est sans effet dans le navigateur.
      if (vfs && typeof vfs === 'object' && typeof pdfMake.addVirtualFileSystem === 'function') {
        pdfMake.addVirtualFileSystem(vfs)
      }
      return pdfMake
    })
  }
  return pdfMakePromise
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function pdfSlugForFamily(cssFamily) {
  const option = FONT_OPTIONS.find((f) => f.value === cssFamily)
  return option?.pdf ?? null
}

async function ensureFont(pdfMake, slug) {
  if (pdfMake.customFonts?.[slug]) return slug
  const variants = [
    ['normal', '400-normal'],
    ['bold', '700-normal'],
    ['italics', '400-italic'],
    ['bolditalics', '700-italic'],
  ]
  const fontDef = {}
  const vfsEntries = {}
  const results = await Promise.allSettled(
    variants.map(async ([name, variant]) => {
      const url = `https://cdn.jsdelivr.net/fontsource/fonts/${slug}@latest/latin-${variant}.ttf`
      const res = await fetch(url)
      if (!res.ok) {
        throw new Error(translate('pdfExport.fontHttpError', {
          font: slug,
          variant,
          status: res.status,
        }))
      }
      return [name, `${slug}-${name}.ttf`, arrayBufferToBase64(await res.arrayBuffer())]
    })
  )
  for (const r of results) {
    if (r.status === 'fulfilled') {
      const [name, filename, base64] = r.value
      fontDef[name] = filename
      vfsEntries[filename] = base64
    }
  }
  if (!fontDef.normal || !fontDef.bold) {
    throw new Error(translate('pdfExport.fontUnavailable', { font: slug }))
  }
  pdfMake.addVirtualFileSystem(vfsEntries)
  pdfMake.addFonts({ [slug]: fontDef })
  pdfMake.customFonts = { ...pdfMake.customFonts, [slug]: true }
  return slug
}

async function resolveFonts(pdfMake, styles) {
  const body = await ensureFont(pdfMake, pdfSlugForFamily(styles.fontFamily) ?? 'inter').catch(() => null)
  const mono = await ensureFont(pdfMake, 'jetbrains-mono').catch(() => null)
  return { body: body ?? 'Roboto', mono: mono ?? 'Roboto' }
}

function ptFromEm(emValue, basePt) {
  const n = parseFloat(emValue)
  return Number.isFinite(n) ? n * basePt : 0.6 * basePt
}

function pdfFontSize(value, basePt) {
  const text = String(value || '').trim().toLowerCase()
  const size = parseFloat(text)
  if (!Number.isFinite(size)) return null
  if (text.endsWith('px')) return Math.round(size * 72 / 96 * 100) / 100
  if (text.endsWith('em') || text.endsWith('rem')) return Math.round(size * basePt * 100) / 100
  if (text.endsWith('%')) return Math.round(size / 100 * basePt * 100) / 100
  return size
}

// ---- Récupération des images distantes en dataURL ----

async function fetchImageAsDataUrl(src) {
  try {
    const res = await fetch(src, { mode: 'cors' })
    if (!res.ok) return null
    const blob = await res.blob()
    if (blob.size > 8 * 1024 * 1024) return null
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

async function inlineImages(root) {
  const imgs = [...root.querySelectorAll('img')]
    .filter((img) => !img.classList.contains('mermaid-img'))
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src') ?? ''
      const isDataUrl = /^data:image\//i.test(src)
      if (!isDataUrl && !/^https?:/i.test(src)) return
      const dataUrl = isDataUrl ? src : await fetchImageAsDataUrl(src)
      if (dataUrl) {
        img.dataset.pdfSrc = dataUrl
        const probe = new Image()
        const size = await new Promise((resolve) => {
          probe.onload = () => resolve({ w: probe.naturalWidth, h: probe.naturalHeight })
          probe.onerror = () => resolve(null)
          probe.src = dataUrl
        })
        img.dataset.w = String(size?.w ?? 600)
        img.dataset.h = String(size?.h ?? 400)
      }
    })
  )
}

// ---- Conversion HTML -> contenu pdfmake ----

function collapse(text) {
  return text.replace(/\s+/g, ' ')
}

const PDF_NAMED_COLORS = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  grey: '#808080',
}

function pdfColor(value) {
  const color = String(value ?? '').trim()
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color
  const match = color.match(/^rgba?\(\s*(\d{1,3})\s*(?:,|\s)\s*(\d{1,3})\s*(?:,|\s)\s*(\d{1,3})/i)
  if (match) {
    const parts = match.slice(1, 4).map(Number)
    if (parts.every((part) => part >= 0 && part <= 255)) {
      return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`
    }
  }
  return PDF_NAMED_COLORS[color.toLowerCase()] || null
}

function styledRuns(runs, { color, background, fontSize, basePt } = {}) {
  const textColor = color ? pdfColor(color) : null
  const highlightColor = background ? pdfColor(background) : null
  const size = fontSize ? pdfFontSize(fontSize, basePt || 11) : null
  return runs.map((run) => {
    const value = typeof run === 'string' ? { text: run } : run
    return {
      ...value,
      ...(textColor && !value.color ? { color: textColor } : {}),
      ...(highlightColor && !value.background ? { background: highlightColor } : {}),
      ...(size && !value.fontSize ? { fontSize: size } : {}),
    }
  })
}

function inlineRuns(node, ctx) {
  const runs = []
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = collapse(child.textContent ?? '')
      if (text) runs.push(text)
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const tag = child.tagName
    if (tag === 'BR') {
      runs.push({ text: '\n' })
      continue
    }
    const nested = inlineRuns(child, ctx)
    if (!nested.length) continue
    if (tag === 'STRONG' || tag === 'B') {
      runs.push(...nested.map((r) => (typeof r === 'string' ? { text: r, bold: true } : { ...r, bold: true })))
    } else if (tag === 'EM' || tag === 'I') {
      runs.push(...nested.map((r) => (typeof r === 'string' ? { text: r, italics: true } : { ...r, italics: true })))
    } else if (tag === 'DEL' || tag === 'S') {
      runs.push(...nested.map((r) => (typeof r === 'string' ? { text: r, decoration: 'lineThrough' } : { ...r, decoration: 'lineThrough' })))
    } else if (tag === 'CODE') {
      runs.push({ text: child.textContent ?? '', font: ctx.mono, background: '#f0f2f4' })
    } else if (tag === 'SPAN') {
      runs.push(...styledRuns(nested, {
        color: child.style?.color,
        background: child.style?.backgroundColor,
        fontSize: child.style?.fontSize,
        basePt: ctx.basePt,
      }))
    } else if (tag === 'MARK') {
      runs.push(...styledRuns(nested, {
        background: child.getAttribute('data-color') || child.style?.backgroundColor,
      }))
    } else if (tag === 'A') {
      const href = child.getAttribute('href') ?? ''
      runs.push(...nested.map((r) => (typeof r === 'string' ? { text: r, link: href, color: '#0969da' } : { ...r, link: href, color: '#0969da' })))
    } else {
      runs.push(...nested)
    }
  }
  return runs
}

function headingSize(level, ctx) {
  const factors = { 1: 1.9, 2: 1.45, 3: 1.2, 4: 1.05, 5: 0.95, 6: 0.9 }
  return Math.round(ctx.basePt * (factors[level] ?? 1) * ctx.headingScale * 100) / 100
}

function listItems(listEl, ctx) {
  return [...listEl.children].map((li) => {
    const blocks = []
    let para = []
    const flush = () => {
      if (para.length) {
        blocks.push({ text: para, margin: [0, 0, 0, ctx.gapPt] })
        para = []
      }
    }
    for (const child of li.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = collapse(child.textContent ?? '')
        if (text) para.push(text)
      } else if (child.tagName === 'UL' || child.tagName === 'OL') {
        flush()
        blocks.push(child.tagName === 'UL' ? { ul: listItems(child, ctx) } : { ol: listItems(child, ctx) })
      } else if (child.tagName === 'P') {
        para.push(...inlineRuns(child, ctx))
      } else if (child.tagName === 'PRE') {
        flush()
        blocks.push(codeBlock(child, ctx))
      } else {
        para.push(...inlineRuns(child, ctx))
      }
    }
    flush()
    return blocks.length === 1 ? blocks[0] : blocks
  })
}

function imageBlock(imageEl, ctx) {
  const src = imageEl.dataset.pdfSrc || (/^data:image\//i.test(imageEl.getAttribute('src') || '') ? imageEl.getAttribute('src') : '')
  if (!src) {
    return { text: translate('pdfExport.imageUnavailable'), italics: true, color: '#8b949e', margin: [0, 0, 0, ctx.gapPt] }
  }
  return {
    image: src,
    fit: [ctx.contentWidthPt, ctx.contentHeightPt],
    alignment: 'center',
    margin: [0, 4, 0, ctx.gapPt],
  }
}

function paragraphBlocks(el, ctx) {
  const blocks = []
  let runs = []
  const flush = () => {
    if (!runs.length) return
    blocks.push({ text: runs, margin: [0, 0, 0, ctx.gapPt], alignment: textAlignment(el) })
    runs = []
  }

  for (const child of el.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = collapse(child.textContent ?? '')
      if (text) runs.push(text)
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    if (child.tagName === 'IMG' && !child.classList.contains('mermaid-img')) {
      flush()
      blocks.push(imageBlock(child, ctx))
      continue
    }
    if (child.tagName === 'BR') {
      runs.push({ text: '\n' })
      continue
    }
    runs.push(...inlineRuns(child, ctx))
  }
  flush()
  return blocks
}

function codeBlock(preEl, ctx) {
  // Un bloc ```mermaid converti contient une image à la place du code :
  // on la rend comme une image, pas comme du code.
  const img = preEl.querySelector('img.mermaid-img')
  if (img?.getAttribute('src')) {
    return {
      image: img.getAttribute('src'),
      fit: [ctx.contentWidthPt, ctx.contentHeightPt],
      alignment: 'center',
      margin: [0, 2, 0, ctx.gapPt],
    }
  }
  const code = preEl.querySelector('code')
  const runs = code ? codeRuns(code, ctx) : []
  const text = runs.length
    ? runs
    : [{ text: (code?.textContent ?? preEl.textContent ?? '').replace(/\n$/, ''), font: ctx.mono }]
  return {
    table: {
      body: [[{ text, fillColor: '#f6f8fa', color: '#24292f' }]],
      widths: ['*'],
    },
    layout: {
      hLineWidth: () => 1,
      vLineWidth: () => 1,
      hLineColor: () => '#e1e4e8',
      vLineColor: () => '#e1e4e8',
      paddingLeft: () => 10,
      paddingRight: () => 10,
      paddingTop: () => 8,
      paddingBottom: () => 8,
    },
    margin: [0, 2, 0, ctx.gapPt],
  }
}

function blockquote(el, ctx) {
  const paras = [...el.children].filter((c) => c.tagName === 'P')
  const text = paras.length ? paras.flatMap((p) => [...inlineRuns(p, ctx), { text: '\n' }]) : inlineRuns(el, ctx)
  return {
    table: {
      body: [[{ text, color: '#57606a', fillColor: '#f6f8fa' }]],
      widths: ['*'],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: (i) => (i === 0 ? 3 : 0),
      vLineColor: () => '#d0d7de',
      paddingLeft: () => 12,
      paddingRight: () => 10,
      paddingTop: () => 6,
      paddingBottom: () => 6,
    },
    margin: [0, 2, 0, ctx.gapPt],
  }
}

function dataTable(tableEl, ctx) {
  const rows = [...tableEl.querySelectorAll('tr')]
  const headerRows = tableEl.querySelector('thead') ? 1 : 0
  const colCount = rows[0]?.children.length ?? 1
  const body = rows.map((tr) =>
    [...tr.children].map((cell) => ({
      text: inlineRuns(cell, ctx),
      bold: cell.tagName === 'TH',
      fillColor: cell.tagName === 'TH' ? '#f6f8fa' : undefined,
    }))
  )
  return {
    table: {
      headerRows,
      body: body.length ? body : [[{ text: '' }]],
      widths: Array(colCount).fill('auto'),
    },
    layout: {
      hLineWidth: () => 1,
      vLineWidth: () => 1,
      hLineColor: () => '#d0d7de',
      vLineColor: () => '#d0d7de',
      paddingLeft: () => 8,
      paddingRight: () => 8,
      paddingTop: () => 5,
      paddingBottom: () => 5,
    },
    margin: [0, 2, 0, ctx.gapPt],
  }
}

function textAlignment(element) {
  const alignment = element.style?.textAlign || element.getAttribute('align')
  return ['left', 'center', 'right', 'justify'].includes(alignment) ? alignment : undefined
}

const HLJS_COLORS = {
  'hljs-keyword': '#cf222e',
  'hljs-selector-tag': '#cf222e',
  'hljs-literal': '#0550ae',
  'hljs-string': '#0a3069',
  'hljs-comment': '#6e7781',
  'hljs-title': '#8250df',
  'hljs-number': '#0550ae',
  'hljs-attr': '#0550ae',
  'hljs-built_in': '#0550ae',
  'hljs-type': '#953800',
  'hljs-variable': '#953800',
}

function codeColor(element) {
  return [...element.classList].map((name) => HLJS_COLORS[name]).find(Boolean)
}

function codeRuns(node, ctx, inheritedColor) {
  const runs = []
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      runs.push({
        text: child.textContent ?? '',
        font: ctx.mono,
        ...(inheritedColor ? { color: inheritedColor } : {}),
      })
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    runs.push(...codeRuns(child, ctx, codeColor(child) || inheritedColor))
  }
  return runs
}

function buildBlocks(root, ctx) {
  const blocks = []
  const meta = { firstH1Index: -1, tocMarkerIndex: -1 }
  const push = (node, tag) => {
    if (tag === 'H1' && meta.firstH1Index === -1) meta.firstH1Index = blocks.length
    blocks.push(node)
  }
  let pendingBreak = false
  const pushBlock = (node, tag) => {
    if (pendingBreak) {
      // pdfmake 0.3 : saut de page par nœud = pageBreak: 'before'
      node.pageBreak = 'before'
      pendingBreak = false
    }
    push(node, tag)
  }

  for (const el of root.children) {
    const tag = el.tagName
    const cls = el.classList

    if (cls?.contains('toc-marker')) {
      meta.tocMarkerIndex = blocks.length
      continue
    }

    if (cls?.contains('page-break')) {
      pendingBreak = true
      continue
    }

    if (cls?.contains('mermaid-img')) {
      const src = el.getAttribute('src')
      if (src) {
        pushBlock({
          image: src,
          fit: [ctx.contentWidthPt, ctx.contentHeightPt],
          alignment: 'center',
          margin: [0, 4, 0, ctx.gapPt],
        })
      }
      continue
    }

    if (/^H[1-6]$/.test(tag)) {
      const level = Number(tag.slice(1))
      pushBlock({
        text: inlineRuns(el, ctx),
        fontSize: headingSize(level, ctx),
        bold: true,
        margin: [0, level === 1 ? 0 : ctx.gapPt * 1.2, 0, ctx.gapPt * 0.6],
        tocItem: level <= ctx.tocDepth ? true : undefined,
        id: el.id || undefined,
        alignment: textAlignment(el),
      }, tag)
      continue
    }

    switch (tag) {
      case 'P':
        if (el.querySelector('img:not(.mermaid-img)')) {
          paragraphBlocks(el, ctx).forEach((block) => pushBlock(block))
        } else {
          pushBlock({ text: inlineRuns(el, ctx), margin: [0, 0, 0, ctx.gapPt], alignment: textAlignment(el) })
        }
        break
      case 'UL':
        pushBlock({ ul: listItems(el, ctx), margin: [0, 0, 0, ctx.gapPt] })
        break
      case 'OL':
        pushBlock({ ol: listItems(el, ctx), margin: [0, 0, 0, ctx.gapPt] })
        break
      case 'PRE':
        pushBlock(codeBlock(el, ctx))
        break
      case 'BLOCKQUOTE':
        pushBlock(blockquote(el, ctx))
        break
      case 'TABLE':
        pushBlock(dataTable(el, ctx))
        break
      case 'HR':
        pushBlock({
          canvas: [{ type: 'line', x1: 0, y1: 0, x2: ctx.contentWidthPt, y2: 0, lineWidth: 1, lineColor: '#d8dee4' }],
          margin: [0, ctx.gapPt, 0, ctx.gapPt],
        })
        break
      case 'IMG':
        pushBlock(imageBlock(el, ctx))
        break
      case 'DIV':
        if (cls?.contains('mermaid')) continue
        buildBlocks(el, ctx).blocks.forEach((b) => pushBlock(b))
        break
      default:
        pushBlock({ text: inlineRuns(el, ctx), margin: [0, 0, 0, ctx.gapPt] })
    }
  }
  return { blocks, meta }
}

// ---- En-tête / pied de page ----

function runningLine(styles, page, pages, isHeader, marginPt) {
  const hideFirst = isHeader ? styles.hideHeaderOnFirstPage : styles.hideFooterOnFirstPage
  if (page === 1 && hideFirst) return ''
  const key = isHeader ? 'header' : 'footer'
  const slots = [styles[`${key}Left`] ?? '', styles[`${key}Center`] ?? '', styles[`${key}Right`] ?? '']
  if (!isHeader && styles.showPageNumber) {
    slots[2] = translate('pdfExport.pageNumber', { page, pages })
  }
  if (!slots.some(Boolean)) return ''
  // La zone header/footer de pdfmake couvre toute la largeur de page (x=0) :
  // les marges latérales de la page y sont ignorées. La marge verticale est
  // limitée : le bloc répétable est mesuré avec la hauteur de ligne du style
  // par défaut (~17 pt) et disparaît s'il dépasse la zone (marginPt de haut).
  const vOffset = isHeader
    ? Math.max(2, marginPt * 0.2)
    : Math.max(2, marginPt - 18)
  return {
    columns: [
      { text: slots[0], alignment: 'left' },
      { text: slots[1], alignment: 'center' },
      { text: slots[2], alignment: 'right' },
    ],
    fontSize: 8.5,
    color: '#555555',
    margin: [marginPt, vOffset, marginPt, 0],
  }
}

// ---- Point d'entrée ----

export async function createPdfBlob({ renderedHtml, styles }) {
  const pdfMake = await loadPdfMake()
  const fonts = await resolveFonts(pdfMake, styles)

  // Les blocs ```mermaid deviennent des images (même pipeline que l'aperçu),
  // sinon le code source du diagramme part tel quel dans le PDF.
  const html = await convertMermaidToImages(renderedHtml)

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  await inlineImages(doc.body)

  const geometry = getPageGeometry(styles)
  const pageWidthPt = geometry.pageWidthMm * MM_TO_PT
  const pageHeightPt = geometry.pageHeightMm * MM_TO_PT
  const marginPt = geometry.marginMm * MM_TO_PT
  const basePt = Number(styles.fontSizePt) || 11
  const ctx = {
    mono: fonts.mono,
    basePt,
    headingScale: Number(styles.headingScale) || 1.15,
    gapPt: ptFromEm(styles.paragraphGap, basePt),
    tocDepth: Number(styles.tocDepth) || 3,
    contentWidthPt: pageWidthPt - 2 * marginPt,
    contentHeightPt: pageHeightPt - 2 * marginPt,
  }

  const { blocks, meta } = buildBlocks(doc.body, ctx)
  const content = [...blocks]
  if (styles.showToc) {
    const tocNodes = [
      {
        text: styles.tocTitle || translate('pdfExport.tocTitle'),
        fontSize: headingSize(2, ctx),
        bold: true,
        margin: [0, 0, 0, 12],
      },
      { toc: {} },
    ]
    const insertAt = meta.tocMarkerIndex >= 0
      ? meta.tocMarkerIndex
      : meta.firstH1Index >= 0 ? meta.firstH1Index + 1 : 0
    content.splice(insertAt, 0, ...tocNodes)
  }

  const docDefinition = {
    pageSize: styles.pageFormat === 'letter' ? 'LETTER' : 'A4',
    pageMargins: [marginPt, marginPt, marginPt, marginPt],
    defaultStyle: {
      font: fonts.body,
      fontSize: basePt,
      lineHeight: Number(styles.lineHeight) || 1.5,
      // Aligner pdfmake sur le line-height CSS utilisé par le DOM Office.
      lineHeightMode: 'css',
      color: '#1f2328',
    },
    header: (page, pages) => runningLine(styles, page, pages, true, marginPt),
    footer: (page, pages) => runningLine(styles, page, pages, false, marginPt),
    content,
    styles: {},
  }

  // Attendre le Blob évite de fermer la progression avant la fin du PDF.
  return pdfMake.createPdf(docDefinition).getBlob()
}
