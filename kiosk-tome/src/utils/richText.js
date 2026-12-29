import { Extension, Node } from '@tiptap/core'
import { Plugin, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import CodeBlock from '@tiptap/extension-code-block'
import { TableKit } from '@tiptap/extension-table'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import { FontSize, TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { Highlight } from '@tiptap/extension-highlight'
import { renderMermaidSvg } from './mermaid'
import { onLanguageChange, translate } from './traduction'
import {
  codeBlockIndentAfterEnter,
  formatCodeForLanguage,
  getCodeLanguageOptions,
  highlightCodeSegments,
} from './codeBlock'

const tocMarkerListeners = new Set()
let currentTocMarkerHtml = ''

// Les nodes TipTap sont créés hors du cycle Vue. Ce petit canal permet à
// OfficePane de fournir le sommaire sans recréer l'éditeur à chaque titre.
export function updateTocMarkerHtml(html) {
  currentTocMarkerHtml = html || ''
  for (const listener of tocMarkerListeners) listener(currentTocMarkerHtml)
}

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }, { tag: 'div.page-break' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      {
        ...HTMLAttributes,
        class: 'page-break office-page-frame',
        'data-page-break': 'true',
        contenteditable: 'false',
      },
      translate('richText.pageBreak'),
    ]
  },
  addNodeView() {
    return ({ node: initialNode }) => {
      const dom = document.createElement('div')
      dom.className = 'page-break office-page-frame'
      dom.setAttribute('data-page-break', 'true')
      dom.contentEditable = 'false'

      const updateLabel = () => {
        dom.textContent = translate('richText.pageBreak')
      }
      updateLabel()
      const unsubscribe = onLanguageChange(updateLabel)

      return {
        dom,
        update(updatedNode) {
          return updatedNode.type === initialNode.type
        },
        destroy() {
          unsubscribe()
        },
        ignoreMutation() {
          return true
        },
      }
    }
  },
})

export const TocMarker = Node.create({
  name: 'tocMarker',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div.toc-marker' }, { tag: 'div[data-toc-marker]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      {
        ...HTMLAttributes,
        class: 'toc-marker',
        'data-toc-marker': 'true',
      },
    ]
  },
  addNodeView() {
    return ({ node: initialNode }) => {
      let node = initialNode
      const dom = document.createElement('div')
      dom.className = 'toc-marker-node'
      dom.contentEditable = 'false'

      const placeholder = document.createElement('div')
      placeholder.className = 'toc-marker-placeholder'
      placeholder.textContent = translate('richText.tocPlaceholder')
      const unsubscribeLanguage = onLanguageChange(() => {
        placeholder.textContent = translate('richText.tocPlaceholder')
      })

      const generated = document.createElement('div')
      generated.className = 'office-generated-toc'

      function render(html) {
        generated.innerHTML = html || ''
        placeholder.style.display = html ? 'none' : ''
      }

      const listener = (html) => render(html)
      tocMarkerListeners.add(listener)
      render(currentTocMarkerHtml)
      dom.append(placeholder, generated)

      return {
        dom,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false
          node = updatedNode
          return true
        },
        destroy() {
          tocMarkerListeners.delete(listener)
          unsubscribeLanguage()
        },
        stopEvent(event) {
          return event.type === 'click'
        },
        ignoreMutation() {
          return true
        },
      }
    }
  },
})

const MAX_IMAGE_SIZE = 5 * 1024 * 1024

const OfficeImage = Image.configure({ allowBase64: true }).extend({
  renderHTML({ node, HTMLAttributes }) {
    if (!node.attrs.src) return ['div', { 'data-image-placeholder': 'true' }]
    return ['img', HTMLAttributes]
  },
  addNodeView() {
    return ({ node: initialNode, getPos }) => {
      let node = initialNode
      const dom = document.createElement('div')
      dom.className = 'image-node'
      dom.contentEditable = 'false'

      const frame = document.createElement('div')
      frame.className = 'image-node-frame'
      const image = document.createElement('img')
      image.className = 'image-node-preview'
      const placeholder = document.createElement('span')
      placeholder.className = 'image-node-placeholder'
      const error = document.createElement('span')
      error.className = 'image-node-error'
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/*'
      input.hidden = true
      let errorKey = ''

      function showError(key) {
        errorKey = key
        error.textContent = translate(key)
      }

      function render() {
        const src = node.attrs.src || ''
        const label = src ? translate('richText.replaceImage') : translate('richText.chooseImage')
        frame.classList.toggle('has-image', !!src)
        frame.title = label
        placeholder.textContent = label
        placeholder.style.display = src ? 'none' : 'block'
        if (errorKey) error.textContent = translate(errorKey)
        if (src) {
          if (image.getAttribute('src') !== src) image.src = src
          image.alt = node.attrs.alt || ''
          image.style.display = 'block'
        } else {
          image.removeAttribute('src')
          image.style.display = 'none'
        }
      }

      frame.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        errorKey = ''
        error.textContent = ''
        input.value = ''
        input.click()
      })

      input.addEventListener('change', () => {
        const file = input.files?.[0]
        if (!file) return
        const position = getPos()
        if (!file.type.startsWith('image/')) {
          showError('richText.imageFileError')
          return
        }
        if (file.size > MAX_IMAGE_SIZE) {
          showError('richText.imageSizeError')
          return
        }
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof position !== 'number' || typeof reader.result !== 'string') return
          dom.dispatchEvent(new CustomEvent('update-image', {
            bubbles: true,
            detail: { pos: position, src: reader.result, alt: file.name },
          }))
        }
        reader.onerror = () => {
          showError('richText.imageReadError')
        }
        reader.readAsDataURL(file)
      })

      frame.append(image, placeholder)
      dom.append(frame, error, input)
      render()
      const unsubscribeLanguage = onLanguageChange(render)

      return {
        dom,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false
          node = updatedNode
          render()
          return true
        },
        destroy() {
          unsubscribeLanguage()
        },
        stopEvent(event) {
          return dom.contains(event.target)
        },
        ignoreMutation() {
          return true
        },
      }
    }
  },
})

function sourceFromElement(element) {
  return element.getAttribute('data-mermaid-source') || element.textContent || ''
}

export const MermaidBlock = Node.create({
  name: 'mermaid',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      source: {
        default: '',
        parseHTML: sourceFromElement,
        renderHTML: (attributes) => ({ 'data-mermaid-source': attributes.source }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div.mermaid' }]
  },
  renderHTML({ node, HTMLAttributes }) {
    return ['div', { ...HTMLAttributes, class: 'mermaid' }, node.attrs.source]
  },
  addNodeView() {
    return ({ node: initialNode, getPos }) => {
      let node = initialNode
      let destroyed = false
      let drawToken = 0
      let errorKey = ''

      const dom = document.createElement('div')
      dom.className = 'mermaid-node'
      dom.contentEditable = 'false'

      const preview = document.createElement('div')
      preview.className = 'mermaid-node-preview'

      const editButton = document.createElement('button')
      editButton.type = 'button'
      editButton.className = 'mermaid-node-edit'
      editButton.textContent = translate('richText.mermaidEdit')
      editButton.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        const pos = getPos()
        if (typeof pos !== 'number') return
        dom.dispatchEvent(new CustomEvent('edit-mermaid', {
          bubbles: true,
          detail: { pos, source: node.attrs.source },
        }))
      })
      dom.append(preview, editButton)

      async function draw(source) {
        const token = ++drawToken
        try {
          const svg = await renderMermaidSvg(source)
          if (!destroyed && token === drawToken) {
            preview.innerHTML = svg
            errorKey = ''
          }
        } catch {
          if (!destroyed && token === drawToken) {
            errorKey = 'richText.mermaidError'
            preview.textContent = translate(errorKey)
            preview.classList.add('mermaid-node-error')
          }
        }
      }

      draw(node.attrs.source)
      const unsubscribeLanguage = onLanguageChange(() => {
        editButton.textContent = translate('richText.mermaidEdit')
        if (errorKey) preview.textContent = translate(errorKey)
      })

      return {
        dom,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false
          node = updatedNode
          draw(node.attrs.source)
          return true
        },
        destroy() {
          destroyed = true
          unsubscribeLanguage()
        },
        stopEvent(event) {
          return dom.contains(event.target)
        },
        ignoreMutation() {
          return true
        },
      }
    }
  },
})

function codeBlockHighlightDecorations(state) {
  const decorations = []
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock' || !node.attrs.language) return
    const segments = highlightCodeSegments(node.textContent, node.attrs.language)
    let offset = 0
    for (const segment of segments) {
      const classes = segment.classes.join(' ')
      const parts = segment.text.split('\n')
      parts.forEach((part, index) => {
        if (part && classes) {
          const from = pos + 1 + offset
          decorations.push(Decoration.inline(from, from + part.length, { class: classes }))
        }
        offset += part.length
        if (index < parts.length - 1) offset += 1
      })
    }
  })
  return decorations
}

export const OfficeCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ({ node: initialNode, getPos, editor, view }) => {
      let node = initialNode
      const dom = document.createElement('div')
      dom.className = 'code-block-node'

      const header = document.createElement('div')
      header.className = 'code-block-header'
      header.contentEditable = 'false'
      const title = document.createElement('span')
      title.className = 'code-block-title'
      title.textContent = translate('richText.code')

      const languageButton = document.createElement('button')
      languageButton.type = 'button'
      languageButton.className = 'code-block-language'
      languageButton.title = translate('richText.chooseCodeLanguage')
      languageButton.setAttribute('aria-haspopup', 'listbox')
      languageButton.setAttribute('aria-expanded', 'false')

      const list = document.createElement('div')
      list.className = 'code-block-language-list'
      list.setAttribute('role', 'listbox')
      list.hidden = true

      const options = [{ value: '', label: translate('richText.plainText') }, ...getCodeLanguageOptions()]
      const optionButtons = options.map((option) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'code-block-language-option'
        button.dataset.language = option.value
        button.setAttribute('role', 'option')
        button.textContent = option.label
        button.addEventListener('click', (event) => {
          event.preventDefault()
          event.stopPropagation()
          selectLanguage(option.value)
        })
        list.append(button)
        return button
      })

      const pre = document.createElement('pre')
      const code = document.createElement('code')
      pre.append(code)
      header.append(title, languageButton, list)
      dom.append(header, pre)

      function render() {
        const language = node.attrs.language || ''
        title.textContent = translate('richText.code')
        languageButton.title = translate('richText.chooseCodeLanguage')
        languageButton.textContent = language || translate('richText.language')
        languageButton.dataset.language = language
        code.className = language ? `language-${language}` : ''
        optionButtons[0].textContent = translate('richText.plainText')
        for (const button of optionButtons) {
          const active = button.dataset.language === language
          button.classList.toggle('is-active', active)
          button.setAttribute('aria-selected', String(active))
        }
      }

      function closeList() {
        list.hidden = true
        languageButton.setAttribute('aria-expanded', 'false')
      }

      function selectLanguage(language) {
        const pos = getPos()
        if (typeof pos !== 'number') return
        const current = view.state.doc.nodeAt(pos)
        if (!current || current.type.name !== 'codeBlock') return
        const formatted = formatCodeForLanguage(current.textContent, language)
        const replacement = view.state.schema.nodes.codeBlock.create(
          { ...current.attrs, language: language || null },
          formatted ? view.state.schema.text(formatted) : undefined,
        )
        const tr = view.state.tr.replaceWith(pos, pos + current.nodeSize, replacement)
        const selection = view.state.selection
        if (selection.from >= pos + 1 && selection.to <= pos + current.nodeSize - 1) {
          const offset = Math.max(0, Math.min(selection.from - (pos + 1), formatted.length))
          tr.setSelection(TextSelection.create(tr.doc, pos + 1 + offset))
        }
        view.dispatch(tr)
        closeList()
        editor.commands.focus()
      }

      languageButton.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        list.hidden = !list.hidden
        languageButton.setAttribute('aria-expanded', String(!list.hidden))
      })

      function onDocumentClick(event) {
        if (!header.contains(event.target)) closeList()
      }

      document.addEventListener('click', onDocumentClick)
      render()
      const unsubscribeLanguage = onLanguageChange(render)

      return {
        dom,
        contentDOM: code,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false
          node = updatedNode
          render()
          return true
        },
        destroy() {
          document.removeEventListener('click', onDocumentClick)
          unsubscribeLanguage()
        },
        stopEvent(event) {
          return header.contains(event.target)
        },
        ignoreMutation(mutation) {
          return header.contains(mutation.target)
        },
      }
    }
  },
})

function selectionHasAncestor(selection, name) {
  for (let depth = selection.$from.depth; depth > 0; depth -= 1) {
    if (selection.$from.node(depth).type.name === name) return true
  }
  return false
}

function selectionHasCodeMark(selection, storedMarks) {
  const codeMark = selection.$from.doc.type.schema.marks.code
  if (!codeMark) return false
  if (storedMarks) return storedMarks.some((mark) => mark.type === codeMark)
  const previous = selection.$from.nodeBefore
  return selection.$from.marks().some((mark) => mark.type === codeMark) ||
    !!previous?.marks.some((mark) => mark.type === codeMark)
}

function changeCodeBlockLineIndent(editor, outdent = false) {
  const { selection } = editor.state
  const { $from, empty } = selection
  if (!empty || $from.parent.type.name !== 'codeBlock') return false

  const parent = $from.parent
  const parentOffset = $from.parentOffset
  const lineStart = parent.textContent.lastIndexOf('\n', parentOffset - 1) + 1
  const nextNewline = parent.textContent.indexOf('\n', parentOffset)
  const lineEnd = nextNewline === -1 ? parent.textContent.length : nextNewline
  const line = parent.textContent.slice(lineStart, lineEnd)
  const absoluteLineStart = $from.start() + lineStart
  const indent = '    '

  return editor.chain().focus().command(({ tr }) => {
    if (!outdent) {
      tr.insert(absoluteLineStart, editor.state.schema.text(indent))
      tr.setSelection(TextSelection.create(tr.doc, selection.from + indent.length))
      return true
    }

    const leadingSpaces = line.match(/^ */)?.[0].length || 0
    const count = Math.min(leadingSpaces, indent.length)
    if (!count) return true
    tr.delete(absoluteLineStart, absoluteLineStart + count)
    const cursor = Math.max(absoluteLineStart, selection.from - count)
    tr.setSelection(TextSelection.create(tr.doc, cursor))
    return true
  }).run()
}

const EditingBehavior = Extension.create({
  name: 'editingBehavior',
  priority: 200,
  addKeyboardShortcuts() {
    return {
      Tab: () => changeCodeBlockLineIndent(this.editor),
      'Shift-Tab': () => changeCodeBlockLineIndent(this.editor, true),
      Enter: () => {
        const { selection } = this.editor.state
        if (selection.empty && selectionHasAncestor(selection, 'codeBlock')) {
          const { $from } = selection
          const before = $from.parent.textContent.slice(0, $from.parentOffset)
          if (!before.endsWith('\n\n')) {
            const line = before.slice(before.lastIndexOf('\n') + 1)
            const indentation = codeBlockIndentAfterEnter(line, $from.parent.attrs.language || '')
            return this.editor.chain().focus().insertContent(`\n${indentation}`).run()
          }
        }
        if (!selection.empty || !selectionHasAncestor(selection, 'blockquote')) return false
        if (selection.$from.parent.content.size !== 0) return false
        return this.editor.chain().focus().liftEmptyBlock().run()
      },
      Space: () => {
        const { selection, storedMarks } = this.editor.state
        if (!selection.empty || selectionHasAncestor(selection, 'codeBlock')) return false
        const previous = selection.$from.nodeBefore
        if (!previous?.isText || !previous.text.endsWith(' ') || !selectionHasCodeMark(selection, storedMarks)) return false
        // Conserver le code et ses marques ; seule la saisie suivante redevient normale.
        return this.editor.chain().focus().unsetMark('code').run()
      },
    }
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view(editorView) {
          const unsubscribe = onLanguageChange(() => {
            // Recalculer les decorations sans modifier le document ni la sélection.
            editorView.dispatch(editorView.state.tr)
          })
          return { destroy: unsubscribe }
        },
        props: {
          decorations(state) {
            const { selection, storedMarks } = state
            const decorations = codeBlockHighlightDecorations(state)
            if (!selection.empty || selectionHasAncestor(selection, 'codeBlock')) {
              return decorations.length ? DecorationSet.create(state.doc, decorations) : DecorationSet.empty
            }
            let hint = ''
            if (selectionHasAncestor(selection, 'blockquote')) {
              hint = translate('richText.doubleEnterQuote')
            } else if (selectionHasCodeMark(selection, storedMarks)) {
              hint = translate('richText.doubleSpaceCode')
            }
            if (hint) {
              decorations.push(Decoration.widget(selection.from, () => {
                const element = document.createElement('span')
                element.className = 'editor-shadow-hint'
                element.contentEditable = 'false'
                element.textContent = hint
                return element
              }, { side: 1, ignoreSelection: true }))
            }
            return decorations.length ? DecorationSet.create(state.doc, decorations) : DecorationSet.empty
          },
        },
      }),
    ]
  },
})

export const richTextExtensions = [
  StarterKit.configure({
    link: { openOnClick: false },
    codeBlock: false,
  }),
  OfficeCodeBlock.configure({ enableTabIndentation: true, tabSize: 4 }),
  TextStyle,
  FontSize,
  Color,
  Highlight.configure({ multicolor: true }),
  EditingBehavior,
  Placeholder.configure({ placeholder: () => translate('richText.placeholder') }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TableKit.configure({ resizable: false }),
  OfficeImage,
  PageBreak,
  TocMarker,
  MermaidBlock,
]
