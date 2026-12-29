<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { renderMermaidSvg } from '../utils/mermaid'
import { useTranslation } from '../utils/traduction'

const { t, language } = useTranslation()
const props = defineProps({
  editor: { type: Object, default: null },
  initialSource: { type: String, default: '' },
  editPosition: { type: Number, default: null },
})
const emit = defineEmits(['close', 'insert', 'inserted'])
const editing = computed(() => props.editPosition !== null)

const direction = ref('LR')
const nodes = ref([
  { id: 'A', label: t('schema.start') },
  { id: 'B', label: t('schema.processing') },
])
const edges = ref([{ from: 'A', to: 'B' }])
const previewRef = ref(null)
const previewError = ref('')
const advancedSource = ref('')
const advancedDirty = ref(false)
let renderToken = 0

function safeId(value, index) {
  const id = String(value ?? '').trim().replace(/[^A-Za-z0-9_]/g, '_')
  return /^[A-Za-z_]/.test(id) ? id : `N${index + 1}`
}

function label(value) {
  return String(value ?? '').replaceAll('"', '#quot;').replaceAll('[', '').replaceAll(']', '')
}

const generatedSource = computed(() => {
  const lines = [`flowchart ${direction.value}`]
  nodes.value.forEach((node, index) => {
    const id = safeId(node.id, index)
    lines.push(`  ${id}["${label(node.label || id)}"]`)
  })
  edges.value.forEach((edge) => {
    const fromIndex = nodes.value.findIndex((node) => node.id === edge.from)
    const toIndex = nodes.value.findIndex((node) => node.id === edge.to)
    if (fromIndex < 0 || toIndex < 0) return
    lines.push(`  ${safeId(edge.from, fromIndex)} --> ${safeId(edge.to, toIndex)}`)
  })
  return lines.join('\n')
})

const source = computed(() => (advancedDirty.value ? advancedSource.value : generatedSource.value))

function addNode() {
  let number = nodes.value.length + 1
  while (nodes.value.some((node) => node.id === `N${number}`)) number += 1
  nodes.value.push({ id: `N${number}`, label: t('schema.step', { number: number }) })
}

function removeNode(index) {
  if (nodes.value.length <= 1) return
  const [removed] = nodes.value.splice(index, 1)
  edges.value = edges.value.filter((edge) => edge.from !== removed.id && edge.to !== removed.id)
}

function addEdge() {
  if (nodes.value.length < 2) return
  edges.value.push({ from: nodes.value[0].id, to: nodes.value[1].id })
}

function removeEdge(index) {
  edges.value.splice(index, 1)
}

function parseFlowchart(source) {
  const lines = String(source || '').trim().split('\n')
  const directionMatch = lines[0]?.match(/^flowchart\s+(LR|TD)$/i)
  if (!directionMatch) return false
  const parsedNodes = []
  const parsedEdges = []

  function addNode(endpoint) {
    const existing = parsedNodes.find((node) => node.id === endpoint.id)
    if (existing) {
      if (endpoint.label) existing.label = endpoint.label
    } else {
      parsedNodes.push({ id: endpoint.id, label: endpoint.label || endpoint.id })
    }
  }

  function parseEndpoint(value) {
    const match = value.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(?:\[(.*)\])?$/)
    if (!match) return null
    const rawLabel = match[2]?.trim() || ''
    const label = rawLabel.replace(/^"|"$/g, '').replaceAll('#quot;', '"')
    return { id: match[1], label }
  }

  for (const line of lines.slice(1)) {
    const edge = line.match(/^(.+?)\s*-->\s*(.+?)\s*$/)
    if (edge) {
      const from = parseEndpoint(edge[1])
      const to = parseEndpoint(edge[2])
      if (!from || !to) continue
      addNode(from)
      addNode(to)
      parsedEdges.push({ from: from.id, to: to.id })
      continue
    }
    const node = parseEndpoint(line)
    if (node) addNode(node)
  }
  if (!parsedNodes.length) return false
  direction.value = directionMatch[1].toUpperCase()
  nodes.value = parsedNodes
  edges.value = parsedEdges.filter((edge) =>
    parsedNodes.some((node) => node.id === edge.from) &&
    parsedNodes.some((node) => node.id === edge.to)
  )
  return true
}

function initializeSource() {
  if (!props.initialSource) {
    advancedSource.value = ''
    advancedDirty.value = false
    return
  }
  advancedSource.value = props.initialSource
  advancedDirty.value = !parseFlowchart(props.initialSource)
}

function onAdvancedToggle(event) {
  if (!event.target.open || advancedDirty.value) return
  advancedSource.value = generatedSource.value
}

async function drawPreview() {
  const token = ++renderToken
  previewError.value = ''
  try {
    const svg = await renderMermaidSvg(source.value)
    if (token === renderToken && previewRef.value) previewRef.value.innerHTML = svg
  } catch {
    if (token === renderToken) {
      previewError.value = t('schema.invalid')
      if (previewRef.value) previewRef.value.textContent = ''
    }
  }
}

initializeSource()
watch(source, drawPreview)
onMounted(drawPreview)
onBeforeUnmount(() => {
  renderToken += 1
})

function insertSchema() {
  if (!source.value.trim()) {
    previewError.value = t('schema.emptyError')
    return
  }
  if (editing.value && props.editor) {
    const position = props.editPosition
    const node = props.editor.state.doc.nodeAt(position)
    if (node?.type.name !== 'mermaid') {
      previewError.value = t('schema.missing')
      return
    }
    props.editor.commands.command(({ tr }) => {
      tr.setNodeMarkup(position, undefined, { ...node.attrs, source: source.value })
      return true
    })
  } else if (props.editor) {
    props.editor.chain().insertContent({
      type: 'mermaid',
      attrs: { source: source.value },
    }).run()
  } else {
    emit('insert', source.value)
  }
  emit('inserted')
  emit('close')
}
</script>

<template>
  <div class="schema-modal-backdrop" :lang="language" @click.self="emit('close')">
    <section class="schema-modal" role="dialog" aria-modal="true" aria-labelledby="schema-title">
      <header class="schema-modal-header">
        <h2 id="schema-title">{{ editing ? t('schema.editTitle') : t('schema.createTitle') }}</h2>
        <button class="btn btn-chip" type="button" @click="emit('close')">{{ t('common.close') }}</button>
      </header>

      <div class="schema-modal-body">
        <div class="schema-form">
          <label class="schema-field">
            <span>{{ t('schema.orientation') }}</span>
            <select v-model="direction">
              <option value="LR">{{ t('schema.horizontal') }}</option>
              <option value="TD">{{ t('schema.vertical') }}</option>
            </select>
          </label>

          <div class="schema-section-heading">
            <span>{{ t('schema.nodes') }}</span>
            <button class="btn btn-chip" type="button" @click="addNode">{{ t('schema.addNode') }}</button>
          </div>
          <div v-for="(node, index) in nodes" :key="index" class="schema-node-row">
            <input v-model="node.id" :aria-label="t('schema.nodeIdLabel')" :placeholder="t('schema.nodeIdPlaceholder')" />
            <input v-model="node.label" :aria-label="t('schema.nodeTextLabel')" :placeholder="t('schema.nodeTextPlaceholder')" />
            <button class="btn btn-chip" type="button" :disabled="nodes.length === 1" @click="removeNode(index)">{{ t('common.remove') }}</button>
          </div>

          <div class="schema-section-heading">
            <span>{{ t('schema.links') }}</span>
            <button class="btn btn-chip" type="button" :disabled="nodes.length < 2" @click="addEdge">{{ t('schema.addLink') }}</button>
          </div>
          <div v-for="(edge, index) in edges" :key="index" class="schema-edge-row">
            <select v-model="edge.from" :aria-label="t('schema.startNodeLabel')">
              <option v-for="node in nodes" :key="node.id" :value="node.id">{{ node.id }}</option>
            </select>
            <span>{{ t('schema.to') }}</span>
            <select v-model="edge.to" :aria-label="t('schema.endNodeLabel')">
              <option v-for="node in nodes" :key="node.id" :value="node.id">{{ node.id }}</option>
            </select>
            <button class="btn btn-chip" type="button" @click="removeEdge(index)">{{ t('common.remove') }}</button>
          </div>
        </div>

        <div class="schema-preview-panel">
          <span class="schema-label">{{ t('schema.preview') }}</span>
          <div ref="previewRef" class="schema-preview" />
          <p v-if="previewError" class="schema-error">{{ previewError }}</p>
          <details class="schema-advanced" :open="editing && advancedDirty" @toggle="onAdvancedToggle">
            <summary>{{ t('schema.advancedSource') }}</summary>
            <textarea
              v-model="advancedSource"
              class="schema-source"
              :aria-label="t('schema.advancedSource')"
              spellcheck="false"
              @input="advancedDirty = true"
            />
          </details>
        </div>
      </div>

      <footer class="schema-modal-footer">
        <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
        <button class="btn btn-primary" type="button" @click="insertSchema">{{ editing ? t('schema.saveChanges') : t('schema.insert') }}</button>
      </footer>
    </section>
  </div>
</template>
