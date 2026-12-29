import DOMPurify from 'dompurify'
import { htmlToMarkdown } from './markdownSync'
import { getPageGeometry } from './officePagination'
import { translate } from './traduction'

const ODT_MIME = 'application/vnd.oasis.opendocument.text'
const OFFICE_NS = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0'
const STYLE_NS = 'urn:oasis:names:tc:opendocument:xmlns:style:1.0'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8"?>'
const CONTENT_NAMESPACES = [
  'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"',
  'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"',
  'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"',
  'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"',
  'xmlns:xlink="http://www.w3.org/1999/xlink"',
  'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"',
  'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"',
  'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"',
].join(' ')

function escapeMarkup(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character])
}

function localName(element) {
  return element?.localName || element?.nodeName?.split(':').pop() || ''
}

function attribute(element, name) {
  if (!element?.attributes) return ''
  for (const item of element.attributes) {
    if (item.localName === name || item.name === name) return item.value
  }
  return ''
}

function children(element, name) {
  if (!element) return []
  return [...element.childNodes].filter((node) =>
    node.nodeType === 1 && (!name || localName(node) === name)
  )
}

function firstChild(element, name) {
  return children(element, name)[0] || null
}

function odtError(key) {
  const error = new Error(translate(key))
  error.isOdtError = true
  return error
}

async function loadJSZip() {
  const module = await import('jszip')
  return module.default
}

function parseXml(source) {
  const document = new DOMParser().parseFromString(source, 'application/xml')
  if (document.querySelector('parsererror')) throw odtError('odt.invalid')
  return document
}

function properties(element) {
  const result = {}
  if (!element) return result
  for (const item of element.attributes) result[item.localName] = item.value
  return result
}

function readStyles(...documents) {
  const styles = new Map()
  for (const document of documents) {
    if (!document) continue
    for (const element of document.getElementsByTagName('*')) {
      if (localName(element) !== 'style' || element.namespaceURI !== STYLE_NS) continue
      const name = attribute(element, 'name')
      if (!name) continue
      styles.set(name, {
        text: properties(firstChild(element, 'text-properties')),
        paragraph: properties(firstChild(element, 'paragraph-properties')),
        parent: attribute(element, 'parent-style-name'),
      })
    }
  }
  return styles
}

function resolveStyle(name, styles, seen = new Set()) {
  if (!name || seen.has(name)) return { text: {}, paragraph: {} }
  seen.add(name)
  const style = styles.get(name)
  if (!style) return { text: {}, paragraph: {} }
  const parent = resolveStyle(style.parent, styles, seen)
  return {
    text: { ...parent.text, ...style.text },
    paragraph: { ...parent.paragraph, ...style.paragraph },
  }
}

function styleHierarchy(name, styles, seen = new Set()) {
  if (!name || seen.has(name)) return []
  seen.add(name)
  const style = styles.get(name)
  return [name, ...styleHierarchy(style?.parent, styles, seen)]
}

function readListStyles(...documents) {
  const styles = new Map()
  for (const document of documents) {
    if (!document) continue
    for (const element of document.getElementsByTagName('*')) {
      if (localName(element) !== 'list-style') continue
      const name = attribute(element, 'name')
      if (!name) continue
      const numbered = children(element).some((level) => localName(level) === 'list-level-style-number')
      styles.set(name, numbered ? 'ol' : 'ul')
    }
  }
  return styles
}

function plainText(element) {
  if (!element) return ''
  if (element.nodeType === 3) return element.nodeValue || ''
  if (element.nodeType !== 1) return ''
  const name = localName(element)
  if (name === 'line-break') return '\n'
  if (name === 'tab') return '\t'
  if (name === 's') return ' '.repeat(Math.max(1, Number(attribute(element, 'c')) || 1))
  return [...element.childNodes].map(plainText).join('')
}

function imageMime(path) {
  const extension = path.split('.').pop()?.toLowerCase()
  return {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    webp: 'image/webp',
  }[extension] || 'application/octet-stream'
}

async function readPictures(zip) {
  const pictures = new Map()
  const entries = Object.values(zip.files).filter((entry) =>
    entry.name.startsWith('Pictures/') && !entry.dir
  )
  for (const entry of entries) {
    try {
      const data = await entry.async('uint8array')
      if (data.length > MAX_IMAGE_BYTES) continue
      let binary = ''
      for (let offset = 0; offset < data.length; offset += 8192) {
        const chunk = data.subarray(offset, offset + 8192)
        binary += String.fromCharCode(...chunk)
      }
      pictures.set(entry.name, `data:${imageMime(entry.name)};base64,${btoa(binary)}`)
    } catch {
      // Une image illisible ne doit pas empêcher l'import du texte.
    }
  }
  return pictures
}

function applyImportedTextStyle(content, style) {
  const properties = style?.text || {}
  let html = content
  const weight = String(properties['font-weight'] || '').toLowerCase()
  const fontStyle = String(properties['font-style'] || '').toLowerCase()
  if (['bold', '700', '600'].includes(weight)) html = `<strong>${html}</strong>`
  if (['italic', 'oblique'].includes(fontStyle)) html = `<em>${html}</em>`
  if (properties['text-underline-style'] && properties['text-underline-style'] !== 'none') {
    html = `<u>${html}</u>`
  }
  if (properties['text-line-through-style'] && properties['text-line-through-style'] !== 'none') {
    html = `<s>${html}</s>`
  }
  if (/mono/i.test(String(properties['font-name'] || ''))) html = `<code>${html}</code>`
  const css = []
  if (properties.color) css.push(`color: ${properties.color}`)
  if (properties['background-color']) css.push(`background-color: ${properties['background-color']}`)
  if (properties['font-size']) css.push(`font-size: ${properties['font-size']}`)
  if (css.length) html = `<span style="${escapeMarkup(css.join('; '))}">${html}</span>`
  return html
}

function importedParagraphStyle(style) {
  const alignment = style?.paragraph?.['text-align']
  return ['left', 'center', 'right', 'justify'].includes(alignment)
    ? ` style="text-align: ${alignment}"`
    : ''
}

function odtToHtml(contentXml, stylesXml, pictures) {
  const contentDocument = parseXml(contentXml)
  const stylesDocument = stylesXml ? parseXml(stylesXml) : null
  const styles = readStyles(contentDocument, stylesDocument)
  const listStyles = readListStyles(contentDocument, stylesDocument)
  const root = contentDocument.getElementsByTagNameNS(OFFICE_NS, 'text')[0] ||
    [...contentDocument.getElementsByTagName('*')].find((element) =>
      localName(element) === 'text' && element.namespaceURI === OFFICE_NS
    )
  if (!root) throw odtError('odt.missingContent')

  function imageHtml(element) {
    const href = attribute(element, 'href')
    const source = pictures.get(href) || pictures.get(href.replace(/^\//, ''))
    if (!source) return ''
    const name = attribute(element, 'name') || 'Image'
    return `<img src="${escapeMarkup(source)}" alt="${escapeMarkup(name)}">`
  }

  function inlineChildren(element) {
    return [...element.childNodes].map((node) => {
      if (node.nodeType === 3) return escapeMarkup(node.nodeValue)
      if (node.nodeType !== 1) return ''
      const name = localName(node)
      if (name === 'line-break') return '<br>'
      if (name === 'tab') return '\t'
      if (name === 's') return ' '.repeat(Math.max(1, Number(attribute(node, 'c')) || 1))
      if (name === 'image') return imageHtml(node)
      const content = inlineChildren(node)
      if (name === 'span') {
        return applyImportedTextStyle(content, resolveStyle(attribute(node, 'style-name'), styles))
      }
      if (name === 'a') {
        const href = attribute(node, 'href')
        return href ? `<a href="${escapeMarkup(href)}">${content}</a>` : content
      }
      return content
    }).join('')
  }

  function listType(element) {
    const name = attribute(element, 'style-name')
    return listStyles.get(name) || (/number|decimal|ordered/i.test(name) ? 'ol' : 'ul')
  }

  function list(element) {
    const tag = listType(element)
    const items = children(element, 'list-item').map((item) => {
      const blocks = children(item)
      let content = blocks.map((child) => block(child)).join('')
      if (!blocks.length) content = `<p>${inlineChildren(item)}</p>`
      return `<li>${content}</li>`
    }).join('')
    return items ? `<${tag}>${items}</${tag}>` : ''
  }

  function table(element) {
    const rows = []
    function collectRows(parent, header = false) {
      for (const child of children(parent)) {
        const name = localName(child)
        if (name === 'table') continue
        if (name === 'table-row') rows.push({ row: child, header })
        else if (name === 'table-header-rows') collectRows(child, true)
        else collectRows(child, header)
      }
    }
    collectRows(element)

    function cell(cellElement, header) {
      const tag = header || localName(cellElement) === 'table-header-cell' ? 'th' : 'td'
      const blocks = children(cellElement).filter((child) =>
        ['p', 'h', 'list', 'table'].includes(localName(child))
      )
      const content = blocks.length
        ? blocks.map((child) => block(child)).join('')
        : inlineChildren(cellElement)
      const colspan = attribute(cellElement, 'number-columns-spanned')
      const rowspan = attribute(cellElement, 'number-rows-spanned')
      return `<${tag}${colspan ? ` colspan="${colspan}"` : ''}${rowspan ? ` rowspan="${rowspan}"` : ''}>${content}</${tag}>`
    }

    function row(item) {
      const cells = children(item.row).filter((child) =>
        ['table-cell', 'covered-table-cell', 'table-header-cell'].includes(localName(child))
      )
      return `<tr>${cells.map((cellElement) => cell(cellElement, item.header)).join('')}</tr>`
    }

    const headerRows = rows.filter((item) => item.header).map(row).join('')
    const bodyRows = rows.filter((item) => !item.header).map(row).join('')
    if (!headerRows && !bodyRows) return ''
    return `<table>${headerRows ? `<thead>${headerRows}</thead>` : ''}<tbody>${bodyRows}</tbody></table>`
  }

  function block(element) {
    const name = localName(element)
    if (name === 'table-of-content') return ''
    if (name === 'p' || name === 'h') {
      const styleName = attribute(element, 'style-name')
      const style = resolveStyle(styleName, styles)
      if (/tocmarker/i.test(styleName)) return '<div class="toc-marker" data-toc-marker="true"></div>'
      if (/code/i.test(styleName)) {
        const classNames = attribute(element, 'class-names')
        const language = classNames.match(/language-([a-z0-9_+-]+)/i)?.[1] || ''
        const classAttribute = language ? ` class="language-${escapeMarkup(language)}"` : ''
        return `<pre><code${classAttribute}>${escapeMarkup(plainText(element))}</code></pre>`
      }
      const hierarchy = styleHierarchy(styleName, styles).join(' ').replace(/_20_/g, '_')
      const inferredHeading = name === 'p'
        ? hierarchy.match(/(?:heading|titre)[_\s-]*([1-6])(?:\b|_)/i)
        : null
      const level = name === 'h'
        ? Math.min(6, Math.max(1, Number(attribute(element, 'outline-level')) || 1))
        : inferredHeading ? Number(inferredHeading[1]) : 0
      const tag = level ? `h${level}` : 'p'
      const pageBreak = style.paragraph['break-before'] === 'page' || /pagebreak/i.test(styleName)
      const paragraph = `<${tag}${importedParagraphStyle(style)}>${inlineChildren(element)}</${tag}>`
      const quote = /quote|citation/i.test(styleName) ? `<blockquote>${paragraph}</blockquote>` : paragraph
      return `${pageBreak ? '<div class="page-break"></div>' : ''}${quote}`
    }
    if (name === 'list') return list(element)
    if (name === 'table') return table(element)
    if (name === 'image') {
      const image = imageHtml(element)
      return image ? `<p>${image}</p>` : ''
    }
    const blockChildren = children(element).filter((child) =>
      ['p', 'h', 'list', 'table', 'section', 'frame', 'image'].includes(localName(child))
    )
    if (blockChildren.length) return blockChildren.map((child) => block(child)).join('')
    const content = inlineChildren(element)
    return content ? `<p>${content}</p>` : ''
  }

  let html = ''
  for (const node of root.childNodes) {
    if (node.nodeType === 3) {
      if (node.nodeValue.trim()) html += `<p>${escapeMarkup(node.nodeValue)}</p>`
    } else if (node.nodeType === 1) {
      html += block(node)
    }
  }
  return html
}

function xmlText(value) {
  return String(value ?? '').split(/(\n|\t| +)/).map((part) => {
    if (part === '\n') return '<text:line-break/>'
    if (part === '\t') return '<text:tab/>'
    if (/^ +$/.test(part)) return `<text:s text:c="${part.length}"/>`
    return escapeMarkup(part)
  }).join('')
}

function attributes(values) {
  return Object.entries(values)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([name, value]) => ` ${name}="${escapeMarkup(value)}"`)
    .join('')
}

function colorValue(value) {
  const color = String(value || '').trim()
  const match = color.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i)
  if (!match) return color
  return `#${match.slice(1).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
}

function fontSizeValue(value) {
  const size = String(value || '')
  if (!size.endsWith('px')) return size
  return `${Math.round(Number.parseFloat(size) * 0.75 * 100) / 100}pt`
}

class OdtExporter {
  constructor(root, styles) {
    this.root = root
    this.styles = styles || {}
    this.textStyles = []
    this.paragraphStyles = []
    this.listStyles = []
    this.textStyleMap = new Map()
    this.paragraphStyleMap = new Map()
    this.listStyleMap = new Map()
    this.pictures = []
  }

  registerText(values) {
    const entries = Object.entries(values).filter(([, value]) => value)
    if (!entries.length) return ''
    const key = JSON.stringify(entries.sort(([first], [second]) => first.localeCompare(second)))
    if (this.textStyleMap.has(key)) return this.textStyleMap.get(key)
    const name = `TomeText${this.textStyles.length + 1}`
    this.textStyleMap.set(key, name)
    this.textStyles.push(`<style:style style:name="${name}" style:family="text"><style:text-properties${attributes(Object.fromEntries(entries))}/></style:style>`)
    return name
  }

  registerParagraph(values = {}, textValues = {}) {
    const paragraphEntries = Object.entries(values).filter(([, value]) => value)
    const textEntries = Object.entries(textValues).filter(([, value]) => value)
    const key = JSON.stringify([paragraphEntries, textEntries])
    if (this.paragraphStyleMap.has(key)) return this.paragraphStyleMap.get(key)
    const name = `TomeParagraph${this.paragraphStyles.length + 1}`
    this.paragraphStyleMap.set(key, name)
    const paragraph = paragraphEntries.length
      ? `<style:paragraph-properties${attributes(Object.fromEntries(paragraphEntries))}/>`
      : ''
    const text = textEntries.length
      ? `<style:text-properties${attributes(Object.fromEntries(textEntries))}/>`
      : ''
    this.paragraphStyles.push(`<style:style style:name="${name}" style:family="paragraph">${paragraph}${text}</style:style>`)
    return name
  }

  image(element) {
    const source = element.getAttribute('src') || ''
    const match = source.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i)
    if (!match) return ''
    const mime = match[1].toLowerCase()
    const extension = mime === 'image/jpeg' ? 'jpg' : mime.split('/').pop()
    const number = this.pictures.length + 1
    const path = `Pictures/image${number}.${extension}`
    this.pictures.push({ path, mime, data: match[2] })
    const name = element.getAttribute('alt') || `Image${number}`
    return `<draw:frame draw:name="${escapeMarkup(name)}" text:anchor-type="paragraph"><draw:image draw:name="${escapeMarkup(name)}" xlink:href="${path}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>`
  }

  inlineChildren(element) {
    return [...element.childNodes].map((node) => this.inline(node)).join('')
  }

  inline(node) {
    if (node.nodeType === 3) return xmlText(node.nodeValue)
    if (node.nodeType !== 1) return ''
    const tag = node.nodeName
    if (tag === 'BR') return '<text:line-break/>'
    if (tag === 'IMG') return this.image(node)
    const values = {}
    if (['STRONG', 'B'].includes(tag)) values['fo:font-weight'] = 'bold'
    if (['EM', 'I'].includes(tag)) values['fo:font-style'] = 'italic'
    if (tag === 'U') values['fo:text-underline-style'] = 'solid'
    if (['S', 'DEL', 'STRIKE'].includes(tag)) values['fo:text-line-through-style'] = 'solid'
    if (tag === 'CODE') values['style:font-name'] = 'Liberation Mono'
    if (tag === 'MARK') values['fo:background-color'] = colorValue(node.getAttribute('data-color') || node.style?.backgroundColor || '#ffeb3b')
    if (node.style) {
      if (node.style.color) values['fo:color'] = colorValue(node.style.color)
      if (node.style.backgroundColor) values['fo:background-color'] = colorValue(node.style.backgroundColor)
      if (node.style.fontSize) values['fo:font-size'] = fontSizeValue(node.style.fontSize)
      if (node.style.fontWeight === 'bold' || Number(node.style.fontWeight) >= 600) values['fo:font-weight'] = 'bold'
      if (['italic', 'oblique'].includes(node.style.fontStyle)) values['fo:font-style'] = 'italic'
      if (node.style.textDecoration.includes('underline')) values['fo:text-underline-style'] = 'solid'
      if (node.style.textDecoration.includes('line-through')) values['fo:text-line-through-style'] = 'solid'
    }
    let content = this.inlineChildren(node)
    if (tag === 'A') {
      const href = node.getAttribute('href') || ''
      content = `<text:a xlink:type="simple" xlink:href="${escapeMarkup(href)}">${content}</text:a>`
    }
    const styleName = this.registerText(values)
    return styleName ? `<text:span text:style-name="${styleName}">${content}</text:span>` : content
  }

  paragraph(element, level = 0, quote = false) {
    const values = {}
    if (quote) values['fo:margin-left'] = '1cm'
    const alignment = element.style?.textAlign || element.getAttribute('align')
    if (['left', 'center', 'right', 'justify'].includes(alignment)) values['fo:text-align'] = alignment
    const textValues = level ? {
      'fo:font-size': `${[200, 160, 140, 120, 110, 100][level - 1]}%`,
      'fo:font-weight': 'bold',
    } : {}
    const styleName = quote ? 'TomeQuote' : this.registerParagraph(values, textValues)
    const tag = level ? 'h' : 'p'
    const outline = level ? ` text:outline-level="${level}"` : ''
    const style = styleName ? ` text:style-name="${styleName}"` : ''
    return `<text:${tag}${outline}${style}>${this.inlineChildren(element)}</text:${tag}>`
  }

  code(source, language = '') {
    const classNames = language ? ` text:class-names="language-${escapeMarkup(language)}"` : ''
    return `<text:p text:style-name="TomeCode"${classNames}>${xmlText(source)}</text:p>`
  }

  listStyle(ordered) {
    const key = ordered ? 'ol' : 'ul'
    if (this.listStyleMap.has(key)) return this.listStyleMap.get(key)
    const name = `TomeList${this.listStyleMap.size + 1}`
    this.listStyleMap.set(key, name)
    const level = ordered
      ? '<text:list-level-style-number text:level="1"><style:list-level-properties text:space-before="0cm" text:min-label-width="0.6cm"/><text:numeric-format text:format="1"/></text:list-level-style-number>'
      : '<text:list-level-style-bullet text:level="1"><style:list-level-properties text:space-before="0cm" text:min-label-width="0.6cm"/><text:bullet-char char="•"/></text:list-level-style-bullet>'
    this.listStyles.push(`<text:list-style style:name="${name}">${level}</text:list-style>`)
    return name
  }

  list(element, ordered) {
    const styleName = this.listStyle(ordered)
    const items = children(element, 'li').map((item) => {
      const blocks = children(item)
      const content = blocks.length
        ? blocks.map((child) => this.block(child)).join('')
        : `<text:p>${xmlText(item.textContent)}</text:p>`
      return `<text:list-item>${content}</text:list-item>`
    }).join('')
    return `<text:list text:style-name="${styleName}">${items}</text:list>`
  }

  table(element) {
    const rows = []
    function collect(parent, header = false) {
      for (const child of children(parent)) {
        const name = localName(child)
        if (name === 'table') continue
        if (name === 'tr') rows.push({ row: child, header })
        else if (name === 'thead') collect(child, true)
        else collect(child, header)
      }
    }
    collect(element)
    const rowXml = (item) => {
      const cells = children(item.row).filter((cell) => ['td', 'th'].includes(localName(cell)))
      return `<table:table-row>${cells.map((cell) => {
        const blocks = children(cell).filter((child) => ['p', 'h', 'list', 'table'].includes(localName(child)))
        const content = blocks.length
          ? blocks.map((block) => this.block(block)).join('')
          : `<text:p>${this.inlineChildren(cell)}</text:p>`
        const colspan = attribute(cell, 'number-columns-spanned')
        const rowspan = attribute(cell, 'number-rows-spanned')
        return `<table:table-cell office:value-type="string"${colspan ? ` table:number-columns-spanned="${colspan}"` : ''}${rowspan ? ` table:number-rows-spanned="${rowspan}"` : ''}>${content}</table:table-cell>`
      }).join('')}</table:table-row>`
    }
    const header = rows.filter((item) => item.header).map(rowXml).join('')
    const body = rows.filter((item) => !item.header).map(rowXml).join('')
    const tableNumber = (this.tableCount || 0) + 1
    this.tableCount = tableNumber
    return `<table:table table:name="TomeTable${tableNumber}">${header ? `<table:table-header-rows>${header}</table:table-header-rows>` : ''}${body ? `<table:table-rows>${body}</table:table-rows>` : ''}</table:table>`
  }

  block(node, context = {}) {
    if (node.nodeType === 3) {
      return node.nodeValue.trim() ? `<text:p>${xmlText(node.nodeValue)}</text:p>` : ''
    }
    if (node.nodeType !== 1) return ''
    const tag = node.nodeName
    const classes = node.classList
    if (classes.contains('page-break-spacer')) return ''
    if (classes.contains('page-break')) return '<text:p text:style-name="TomePageBreak"/>'
    if (classes.contains('toc-marker')) return '<text:p text:style-name="TomeTocMarker"/>'
    if (classes.contains('mermaid')) return this.code(node.getAttribute('data-mermaid-source') || node.textContent, 'mermaid')
    if (/^H[1-6]$/.test(tag)) return this.paragraph(node, Number(tag.slice(1)), context.quote)
    if (tag === 'P') return this.paragraph(node, 0, context.quote)
    if (tag === 'UL') return this.list(node, false)
    if (tag === 'OL') return this.list(node, true)
    if (tag === 'TABLE') return this.table(node)
    if (tag === 'PRE') {
      const codeClasses = node.querySelector('code')?.classList || []
      const language = [...codeClasses].find((name) => name.startsWith('language-'))?.slice('language-'.length) || ''
      return this.code(node.textContent, language)
    }
    if (tag === 'HR') return '<text:p text:style-name="TomeHorizontalRule"/>'
    if (tag === 'IMG') {
      const image = this.image(node)
      return image ? `<text:p>${image}</text:p>` : ''
    }
    if (tag === 'BLOCKQUOTE') return [...node.children].map((child) => this.block(child, { quote: true })).join('')
    const blockTags = ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'DIV']
    if ([...node.children].some((child) => blockTags.includes(child.nodeName))) {
      return [...node.children].map((child) => this.block(child, context)).join('')
    }
    return this.paragraph(node, 0, context.quote)
  }

  build() {
    const body = [...this.root.childNodes].map((node) => this.block(node)).join('')
    const specialStyles = `
      <style:style style:name="TomePageBreak" style:family="paragraph"><style:paragraph-properties fo:break-before="page"/></style:style>
      <style:style style:name="TomeTocMarker" style:family="paragraph"><style:text-properties fo:color="#808080"/></style:style>
      <style:style style:name="TomeCode" style:family="paragraph"><style:paragraph-properties fo:margin-top="0.1cm" fo:margin-bottom="0.1cm"/><style:text-properties style:font-name="Liberation Mono" fo:font-size="9pt" fo:background-color="#f0f2f4"/></style:style>
      <style:style style:name="TomeQuote" style:family="paragraph"><style:paragraph-properties fo:margin-left="1cm"/></style:style>
      <style:style style:name="TomeHorizontalRule" style:family="paragraph"><style:paragraph-properties fo:border-bottom="0.02cm solid #808080"/></style:style>`
    return {
      body,
      automaticStyles: `${this.textStyles.join('')}${this.paragraphStyles.join('')}${this.listStyles.join('')}${specialStyles}`,
      pictures: this.pictures,
    }
  }
}

function pageLayout(styles) {
  const geometry = getPageGeometry(styles)
  const margin = geometry.marginMm
  return `<style:page-layout style:name="TomePage"><style:page-layout-properties fo:page-width="${geometry.pageWidthMm / 10}cm" fo:page-height="${geometry.pageHeightMm / 10}cm" style:print-orientation="portrait" fo:margin-top="${margin}mm" fo:margin-bottom="${margin}mm" fo:margin-left="${margin}mm" fo:margin-right="${margin}mm"/></style:page-layout>`
}

function fontName(styles) {
  const value = String(styles?.fontFamily || 'Inter').split(',')[0].replace(/['"]/g, '').trim()
  return value || 'Inter'
}

function stylesXml(styles) {
  const font = fontName(styles)
  const size = Number(styles?.fontSizePt) || 11
  return `${XML_HEAD}<office:document-styles ${CONTENT_NAMESPACES} office:version="1.2">
    <office:font-face-decls><style:font-face style:name="${escapeMarkup(font)}" svg:font-family="${escapeMarkup(font)}"/><style:font-face style:name="Liberation Mono" svg:font-family="Liberation Mono"/></office:font-face-decls>
    <office:styles>
      <style:default-style style:family="paragraph"><style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="${escapeMarkup(font)}" fo:font-size="${size}pt"/></style:default-style>
      <style:style style:name="Standard" style:family="paragraph"><style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="${escapeMarkup(font)}" fo:font-size="${size}pt"/></style:style>
    </office:styles>
    <office:automatic-styles>${pageLayout(styles || {})}</office:automatic-styles>
    <office:master-styles><style:master-page style:name="Standard" style:page-layout-name="TomePage"/></office:master-styles>
  </office:document-styles>`
}

function metaXml() {
  return `${XML_HEAD}<office:document-meta xmlns:office="${OFFICE_NS}" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" office:version="1.2"><office:meta><meta:generator>Tome</meta:generator></office:meta></office:document-meta>`
}

function manifestXml(pictures) {
  const entries = pictures.map((picture) =>
    `<manifest:file-entry manifest:full-path="${escapeMarkup(picture.path)}" manifest:media-type="${escapeMarkup(picture.mime)}"/>`
  ).join('')
  return `${XML_HEAD}<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${ODT_MIME}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>${entries}</manifest:manifest>`
}

export async function importOdt(file) {
  try {
    const JSZip = await loadJSZip()
    const zip = await JSZip.loadAsync(await file.arrayBuffer())
    const contentEntry = zip.file('content.xml')
    if (!contentEntry) throw odtError('odt.missingContent')
    const mimeEntry = zip.file('mimetype')
    if (mimeEntry) {
      const mime = (await mimeEntry.async('string')).trim()
      if (mime && mime !== ODT_MIME) throw odtError('odt.invalid')
    }
    const stylesEntry = zip.file('styles.xml')
    const [contentXml, stylesXml, pictures] = await Promise.all([
      contentEntry.async('string'),
      stylesEntry ? stylesEntry.async('string') : Promise.resolve(''),
      readPictures(zip),
    ])
    const html = odtToHtml(contentXml, stylesXml, pictures)
    const safeHtml = DOMPurify.sanitize(html, {
      ADD_TAGS: ['mark', 'u'],
      ADD_ATTR: ['class', 'style', 'data-page-break', 'data-toc-marker', 'data-mermaid-source', 'data-color'],
    })
    return htmlToMarkdown(safeHtml)
  } catch (error) {
    if (error?.isOdtError) throw error
    throw odtError('odt.invalid')
  }
}

export async function createOdtBlob({ renderedHtml = '', styles = {} } = {}) {
  try {
    const JSZip = await loadJSZip()
    const document = new DOMParser().parseFromString(String(renderedHtml || ''), 'text/html')
    const exporter = new OdtExporter(document.body, styles)
    const { body, automaticStyles, pictures } = exporter.build()
    const content = `${XML_HEAD}<office:document-content ${CONTENT_NAMESPACES} office:version="1.2"><office:automatic-styles>${automaticStyles}</office:automatic-styles><office:body><office:text>${body}</office:text></office:body></office:document-content>`
    const zip = new JSZip()
    zip.file('mimetype', ODT_MIME, { compression: 'STORE' })
    zip.file('content.xml', content)
    zip.file('styles.xml', stylesXml(styles))
    zip.file('meta.xml', metaXml())
    for (const picture of pictures) zip.file(picture.path, picture.data, { base64: true })
    zip.file('META-INF/manifest.xml', manifestXml(pictures))
    return await zip.generateAsync({
      type: 'blob',
      mimeType: ODT_MIME,
      compression: 'DEFLATE',
      streamFiles: false,
    })
  } catch (error) {
    if (error?.isOdtError) throw error
    throw odtError('odt.exportError')
  }
}
