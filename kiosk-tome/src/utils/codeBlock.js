import hljs from 'highlight.js'

const COMMON_LANGUAGES = [
  { value: 'js', label: 'JavaScript' },
  { value: 'ts', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'json', label: 'JSON' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'java', label: 'Java' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'php', label: 'PHP' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash' },
  { value: 'yaml', label: 'YAML' },
  { value: 'markdown', label: 'Markdown' },
]

export const DEFAULT_CODE_LANGUAGE = 'js'
const INDENTATION = '    '

export function getCodeLanguageOptions() {
  const known = new Set(COMMON_LANGUAGES.map((language) => language.value))
  const others = hljs.listLanguages()
    .filter((language) => !known.has(language))
    .sort()
    .map((language) => ({ value: language, label: language }))
  return [...COMMON_LANGUAGES, ...others]
}

export function formatCodeForLanguage(source, language = '') {
  const normalized = String(source ?? '').replace(/\r\n?/g, '\n')
  let formatted = normalized

  if (language === 'json' && normalized.trim()) {
    try {
      formatted = JSON.stringify(JSON.parse(normalized), null, 2)
    } catch {
      // Un JSON incomplet doit rester éditable pendant la saisie.
    }
  }

  return formatted
    .split('\n')
    .map((line) => line.replace(/\t/g, INDENTATION).replace(/[ \t]+$/g, ''))
    .join('\n')
}

export function codeBlockIndentAfterEnter(line, language = '') {
  const leading = (line.match(/^[ \t]*/)?.[0] || '').replace(/\t/g, INDENTATION)
  const trimmed = line.trim()

  if (language === 'python' || language === 'py') {
    return trimmed.endsWith(':') ? `${leading}${INDENTATION}` : leading
  }

  if (trimmed.endsWith('{') || trimmed.endsWith('(') || trimmed.endsWith('[')) {
    return `${leading}${INDENTATION}`
  }

  if (['java', 'csharp', 'cpp', 'c', 'js', 'ts'].includes(language) && /\b(case|default)\b.*:$/.test(trimmed)) {
    return `${leading}${INDENTATION}`
  }

  return leading
}

export function highlightCodeSegments(source, language) {
  if (typeof document === 'undefined' || !source || !language || !hljs.getLanguage(language)) return []

  try {
    const result = hljs.highlight(source, { language })
    const template = document.createElement('template')
    template.innerHTML = result.value
    const segments = []

    function walk(node, classes) {
      if (node.nodeType === 3) {
        if (node.nodeValue) segments.push({ text: node.nodeValue, classes })
        return
      }
      if (node.nodeType !== 1 && node.nodeType !== 11) return
      const ownClasses = node.nodeType === 1
        ? [...node.classList].filter((className) => className.startsWith('hljs-'))
        : []
      const nextClasses = [...new Set([...classes, ...ownClasses])]
      for (const child of node.childNodes) walk(child, nextClasses)
    }

    walk(template.content, [])
    if (segments.map((segment) => segment.text).join('') !== source) return []
    return segments
  } catch {
    return []
  }
}
