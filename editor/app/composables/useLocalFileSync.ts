import YAML, { type Document } from 'yaml'
import type { ConversationFlow, NodePositionMap } from '@/types/flow'
import { useFlows } from './useFlows'

const fileHandles = shallowReactive(new Map<string, FileSystemFileHandle>())
const fileDocuments = new Map<string, Document>()
const originalFlows = new Map<string, ConversationFlow>()
const FILE_BACKED_FLOWS_KEY = 'file-backed-flow-ids'

function removeOrphanedFileFlows(flowsStore: ReturnType<typeof useFlows>) {
  if (typeof window === 'undefined') return

  const flowIds = JSON.parse(window.sessionStorage.getItem(FILE_BACKED_FLOWS_KEY) || '[]') as string[]
  flowIds.forEach(id => flowsStore.deleteFlow(id))
  window.sessionStorage.removeItem(FILE_BACKED_FLOWS_KEY)
}

function rememberFileBackedFlow(flowId: string) {
  const flowIds = JSON.parse(window.sessionStorage.getItem(FILE_BACKED_FLOWS_KEY) || '[]') as string[]
  if (!flowIds.includes(flowId)) flowIds.push(flowId)
  window.sessionStorage.setItem(FILE_BACKED_FLOWS_KEY, JSON.stringify(flowIds))
}

function flowData(flow: ConversationFlow) {
  return {
    system_prompt: flow.system_prompt,
    initial_node: flow.initial_node,
    nodes: flow.nodes,
    actions: flow.actions || [],
    environment_variables: flow.environment_variables || {},
  }
}

function isEqual(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right)
}

function cloneFlowData(flow: ConversationFlow) {
  return JSON.parse(JSON.stringify(flowData(flow))) as ConversationFlow
}

function patchDocument(document: Document, flow: ConversationFlow, original: ConversationFlow, positions: NodePositionMap) {
  const current = flowData(flow)
  const previous = flowData(original)

  for (const key of ['system_prompt', 'initial_node', 'actions', 'environment_variables'] as const) {
    if (!isEqual(current[key], previous[key])) document.setIn([key], current[key])
  }

  const nodesChanged = current.nodes.length !== previous.nodes.length
    || current.nodes.some((node, index) => !isEqual(node, previous.nodes[index]))
  if (nodesChanged) document.setIn(['nodes'], current.nodes)

  document.setIn(['editor', 'positions'], positions)
}

export function useLocalFileSync() {
  const flowsStore = useFlows()
  removeOrphanedFileFlows(flowsStore)
  const canUseFileSystemAccess = computed(() => typeof window !== 'undefined' && 'showOpenFilePicker' in window)
  const activeFileName = computed(() => {
    const id = flowsStore.activeFlowId.value
    return id ? fileHandles.get(id)?.name || null : null
  })
  const canSave = computed(() => Boolean(flowsStore.activeFlowId.value && activeFileName.value))

  async function openYamlFile() {
    if (!canUseFileSystemAccess.value) {
      throw new Error('The File System Access API is not supported by this browser.')
    }

    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{
        description: 'YAML flow',
        accept: { 'application/yaml': ['.yaml', '.yml'] },
      }],
    })
    const file = await handle.getFile()
    const document = YAML.parseDocument(await file.text())
    if (document.errors.length > 0) throw document.errors[0]
    const data = document.toJS() as ConversationFlow
    const flowId = await flowsStore.importFlowFromFile(file, data)
    fileHandles.set(flowId, handle)
    fileDocuments.set(flowId, document)
    originalFlows.set(flowId, cloneFlowData(data))
    rememberFileBackedFlow(flowId)
  }

  async function saveActiveFlow() {
    const flowId = flowsStore.activeFlowId.value
    const flow = flowsStore.activeFlow.value
    const handle = flowId ? fileHandles.get(flowId) : undefined

    if (!flow || !handle) {
      throw new Error('No local YAML file is connected to the active flow.')
    }

    const document = fileDocuments.get(flowId)
    const original = originalFlows.get(flowId)
    if (!document || !original) throw new Error('The local YAML document is no longer available.')
    patchDocument(document, flow, original, flowsStore.activePositions.value)

    const writable = await handle.createWritable()
    try {
      await writable.write(document.toString({ lineWidth: 0 }))
    }
    finally {
      await writable.close()
    }
    originalFlows.set(flowId, cloneFlowData(flow))
  }

  return {
    activeFileName,
    canSave,
    canUseFileSystemAccess,
    openYamlFile,
    saveActiveFlow,
  }
}
