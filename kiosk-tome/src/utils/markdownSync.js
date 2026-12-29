import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import MarkdownIt from 'markdown-it'

const inlineMarkdown = new MarkdownIt({ html: true, linkify: true })

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*',
  // Turndown traite les éléments vides avant les règles personnalisées.
  // Le saut de page est justement un élément vide : il faut le préserver ici.
  blankReplacement: (content, node) => {
    if (isElement(node) && node.hasAttribute('data-image-placeholder')) return ''
    if (isElement(node) && node.classList.contains('page-break')) {
      return '\n\n=== pagebreak ===\n\n'
    }
    if (isElement(node) && node.classList.contains('toc-marker')) {
      return '\n\n=== sommaire ===\n\n'
    }
    if (isPageBreakSpacer(node)) return ''
    return node.isBlock ? '\n\n' : ''
  },
})

turndown.use(gfm)

// turndown-plugin-gfm émet un seul tilde, que markdown-it ne reconnaît pas
// comme du barré. Conserver la syntaxe GFM standard à deux tildes.
turndown.addRule('strikethrough', {
  filter: ['del', 's', 'strike'],
  replacement: (content) => `~~${content}~~`,
})

function isElement(node) {
  return node.nodeType === 1
}

function escapeAttribute(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function isPageBreakSpacer(node) {
  if (!isElement(node)) return false
  if (node.classList.contains('page-break-spacer')) return !node.textContent.trim()
  if (node.textContent.trim() || node.querySelector('img, video, audio, iframe')) return false
  let next = node.nextSibling
  while (next?.nodeType === 3 && !next.nodeValue.trim()) next = next.nextSibling
  return next?.nodeType === 1 && next.classList.contains('page-break')
}

function fencedCode(language, source, { preserveLeading = false } = {}) {
  let body = String(source ?? '')
  if (!preserveLeading) body = body.replace(/^\n/, '')
  body = body.replace(/\n$/, '')
  return `\n\n\`\`\`${language}\n${body}\n\`\`\`\n\n`
}

// Les blocs spéciaux sont sérialisés explicitement : Turndown ne connaît pas
// les sauts de page ni les sources Mermaid du document.
turndown.addRule('pageBreak', {
  filter: (node) => isElement(node) && node.classList.contains('page-break'),
  replacement: () => '\n\n=== pagebreak ===\n\n',
})

// Une saisie directe dans une page produit un paragraphe de texte, pas le
// <div> spécial. Le reconnaître évite l’échappement `\\===` de Turndown.
turndown.addRule('pageBreakSpacer', {
  filter: (node) =>
    isElement(node) &&
    node.classList.contains('page-break-spacer') &&
    !node.textContent.trim(),
  replacement: () => '',
})

turndown.addRule('pageBreakParagraph', {
  filter: (node) =>
    isElement(node) &&
    ['P', 'DIV'].includes(node.nodeName) &&
    node.children.length === 0 &&
    /^(?:={3,}\s*pagebreak\s*={3,}|<<<\s*pagebreak\s*>>>)$/i.test(node.textContent.trim()),
  replacement: () => '\n\n=== pagebreak ===\n\n',
})

turndown.addRule('mermaidBlock', {
  filter: (node) => isElement(node) && node.classList.contains('mermaid'),
  replacement: (content, node) =>
    fencedCode('mermaid', node.getAttribute('data-mermaid-source') || node.textContent),
})

turndown.addRule('mermaidImage', {
  filter: (node) => isElement(node) && node.classList.contains('mermaid-img'),
  replacement: (content, node) => fencedCode('mermaid', node.dataset.mermaid || ''),
})

turndown.addRule('imagePlaceholder', {
  filter: (node) => isElement(node) && node.hasAttribute('data-image-placeholder'),
  replacement: () => '',
})

turndown.addRule('underline', {
  filter: ['u'],
  replacement: (content) => `<u>${content}</u>`,
})

turndown.addRule('inlineTextStyle', {
  filter: (node) => isElement(node) && node.nodeName === 'SPAN' && (!!node.style?.color || !!node.style?.fontSize || !!node.style?.textDecoration),
  replacement: (content, node) => {
    const styles = []
    if (node.style?.color) styles.push(`color: ${node.style.color}`)
    if (node.style?.fontSize) styles.push(`font-size: ${node.style.fontSize}`)
    if (node.style?.textDecoration) styles.push(`text-decoration: ${node.style.textDecoration}`)
    if (!styles.length) return content
    return `<span style="${escapeAttribute(styles.join('; '))}">${content}</span>`
  },
})

turndown.addRule('highlight', {
  filter: (node) => isElement(node) && node.nodeName === 'MARK',
  replacement: (content, node) => {
    const color = node.getAttribute('data-color') || node.style?.backgroundColor || ''
    const attributes = color
      ? ` data-color="${escapeAttribute(color)}" style="background-color: ${escapeAttribute(color)}"`
      : ''
    return `<mark${attributes}>${content}</mark>`
  },
})

function codeText(node) {
  let value = ''
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      value += child.nodeValue ?? ''
      continue
    }
    if (child.nodeType !== 1) continue
    if (child.nodeName === 'BR') {
      value += '\n'
      continue
    }
    const isBlock = child.nodeName === 'DIV' || child.nodeName === 'P' ||
      (child.nodeName === 'CODE' && node.nodeName === 'PRE')
    if (isBlock && value && !value.endsWith('\n')) value += '\n'
    value += codeText(child)
    if (isBlock && !value.endsWith('\n')) value += '\n'
  }
  return value
}

turndown.addRule('codeBlock', {
  filter: (node) => isElement(node) && node.nodeName === 'PRE',
  replacement: (content, node) => {
    const code = node.querySelector('code')
    const languageClass = [...(code?.classList ?? [])].find((name) => name.startsWith('language-'))
    const language = languageClass?.slice('language-'.length) ?? ''
    const body = codeText(node)
    return fencedCode(language, body, { preserveLeading: true })
  },
})

function alignmentOf(node) {
  const alignment = node.style?.textAlign || node.getAttribute('align')
  return ['left', 'center', 'right', 'justify'].includes(alignment) ? alignment : null
}

// Markdown n'a pas d'alignement natif : on utilise du HTML simple, que
// markdown-it et TipTap savent tous deux relire sans perdre le réglage.
for (const tag of ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']) {
  turndown.addRule(`alignment-${tag}`, {
    filter: (node) => isElement(node) && node.nodeName === tag && alignmentOf(node),
    replacement: (content, node) => {
      const alignment = alignmentOf(node)
      const htmlTag = tag.toLowerCase()
      const inlineContent = tag === 'P' ? content : content.replace(/^#{1,6}\s+/, '')
      return `\n\n<${htmlTag} style="text-align: ${alignment}">${inlineMarkdown.renderInline(inlineContent)}</${htmlTag}>\n\n`
    },
  })
}

turndown.addRule('listItemParagraph', {
  filter: (node) =>
    isElement(node) &&
    node.nodeName === 'P' &&
    node.parentNode?.nodeName === 'LI' &&
    node.parentNode.children.length === 1,
  replacement: (content) => content.trim(),
})

turndown.addRule('tableCellParagraph', {
  filter: (node) =>
    isElement(node) &&
    node.nodeName === 'P' &&
    ['TH', 'TD'].includes(node.parentNode?.nodeName),
  replacement: (content) => content.replace(/\n/g, ' ').trim(),
})

turndown.addRule('tocMarker', {
  filter: (node) => isElement(node) && node.classList.contains('toc-marker'),
  replacement: () => '\n\n=== sommaire ===\n\n',
})

// L'ancien sommaire généré n'est pas une source de document.
turndown.addRule('tocIgnored', {
  filter: (node) => isElement(node) && node.classList.contains('doc-toc'),
  replacement: () => '',
})

function removeInterBlockWhitespace(parent) {
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === 3 && !child.nodeValue.trim()) child.remove()
  }
}

function normalizeTables(html) {
  if (typeof DOMParser === 'undefined') return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blockTags = ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'DIV']
  if ([...doc.body.children].some((element) => blockTags.includes(element.tagName))) {
    removeInterBlockWhitespace(doc.body)
  }
  doc.querySelectorAll('p').forEach((paragraph) => {
    if (isPageBreakSpacer(paragraph)) paragraph.remove()
  })
  doc.querySelectorAll('ol, ul').forEach(removeInterBlockWhitespace)
  doc.querySelectorAll('li').forEach((item) => {
    if ([...item.children].some((element) => ['P', 'UL', 'OL', 'PRE', 'BLOCKQUOTE'].includes(element.tagName))) {
      removeInterBlockWhitespace(item)
    }
  })
  doc.querySelectorAll('table colgroup').forEach((element) => element.remove())
  doc.querySelectorAll('th p, td p').forEach((paragraph) => {
    if (!paragraph.textContent.trim() && !paragraph.querySelector('img, video, audio, iframe')) {
      paragraph.remove()
    }
  })
  doc.querySelectorAll('table [style], table[style]').forEach((element) => {
    if (element.getAttribute('style')?.includes('min-width')) element.removeAttribute('style')
  })
  return doc.body.innerHTML
}

export function htmlToMarkdown(html) {
  const markdown = turndown.turndown(normalizeTables(html)).replace(/\n{3,}/g, '\n\n').trim()
  return markdown ? `${markdown}\n` : ''
}
