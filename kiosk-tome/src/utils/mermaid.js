import mermaid from 'mermaid'
import { translate } from './traduction'

// htmlLabels: false => les libellés sont du SVG pur, ce qui facilite la
// rastérisation pour pdfmake sans foreignObject.
mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  htmlLabels: false,
  flowchart: { htmlLabels: false },
  securityLevel: 'strict',
})

const MERMAID_MAX_WIDTH_PX = 650
let mermaidQueue = Promise.resolve()
let mermaidId = 0

function enqueue(task) {
  const result = mermaidQueue.then(task)
  mermaidQueue = result.catch(() => {})
  return result
}

async function renderMermaidSvgNow(source) {
  mermaidId += 1
  const { svg } = await mermaid.render(`mermaid-document-${mermaidId}`, String(source))
  return svg
}

export function renderMermaidSvg(source) {
  return enqueue(() => renderMermaidSvgNow(source))
}

function svgDimensions(svg) {
  const viewBox = svg.viewBox?.baseVal
  const width = Number(svg.getAttribute('width')) || viewBox?.width || 600
  const height = Number(svg.getAttribute('height')) || viewBox?.height || 400
  return {
    w: Math.max(1, Math.round(width)),
    h: Math.max(1, Math.round(height)),
  }
}

function serializedSvg(svg) {
  const clone = svg.cloneNode(true)
  const { w, h } = svgDimensions(svg)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  return {
    xml: new XMLSerializer().serializeToString(clone),
    w,
    h,
  }
}

function svgDataUrl(svg) {
  const { xml } = serializedSvg(svg)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
}

function svgToPngDataUrl(svg, scale = 2) {
  return new Promise((resolve, reject) => {
    const { xml, w, h } = serializedSvg(svg)
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = w * scale
        canvas.height = h * scale
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error(translate('mermaid.canvasUnavailable'))
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/png'))
      } catch (error) {
        reject(error)
      }
    }
    img.onerror = () => reject(new Error(translate('mermaid.svgRasterizationError')))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
  })
}

function fallbackCodeBlock(source) {
  const pre = document.createElement('pre')
  pre.className = 'hljs mermaid-fallback'
  const code = document.createElement('code')
  code.className = 'language-mermaid'
  code.textContent = source
  pre.append(code)
  return pre
}

async function convertNow(html, scale, format) {
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;left:-99999px;top:0;width:820px'
  document.body.appendChild(host)
  host.innerHTML = html
  try {
    const nodes = [...host.querySelectorAll('div.mermaid')]
    for (const div of nodes) {
      const source = (div.getAttribute('data-mermaid-source') || div.textContent || '').trim()
      if (!source) continue
      try {
        const svg = await renderMermaidSvgNow(source)
        const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
        const { w, h } = svgDimensions(parsed)
        const img = document.createElement('img')
        img.className = 'mermaid-img'
        img.dataset.mermaid = source
        img.src = format === 'svg' ? svgDataUrl(parsed) : await svgToPngDataUrl(parsed, scale)
        const displayWidth = Math.min(w, MERMAID_MAX_WIDTH_PX)
        img.width = displayWidth
        img.height = Math.round(h * (displayWidth / w))
        div.replaceWith(img)
      } catch {
        // Une source invalide reste exportable et modifiable au lieu de
        // disparaître silencieusement de l’aperçu ou du PDF.
        div.replaceWith(fallbackCodeBlock(source))
      }
    }
    return host.innerHTML
  } finally {
    host.remove()
  }
}

// Les aperçus utilisent du SVG (plus net et plus fiable avec Paged.js), tandis
// que pdfmake reçoit des PNG. Les conversions sont sérialisées car Mermaid
// n’aime pas les rendus simultanés.
export async function convertMermaidToImages(html, scale = 2, { format = 'png' } = {}) {
  if (!html || !html.includes('mermaid')) return html
  return enqueue(() => convertNow(html, scale, format))
}

export function convertMermaidToSvgImages(html) {
  return convertMermaidToImages(html, 2, { format: 'svg' })
}
