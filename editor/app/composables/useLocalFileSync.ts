import { useFlows } from './useFlows'
import { useExport } from './useExport'

const fileHandles = new Map<string, FileSystemFileHandle>()

export function useLocalFileSync() {
  const flowsStore = useFlows()
  const exportUtil = useExport()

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
    const flowId = await flowsStore.importFlowFromFile(file)
    fileHandles.set(flowId, handle)
  }

  async function saveActiveFlow() {
    const flowId = flowsStore.activeFlowId.value
    const flow = flowsStore.activeFlow.value
    const handle = flowId ? fileHandles.get(flowId) : undefined

    if (!flow || !handle) {
      throw new Error('No local YAML file is connected to the active flow.')
    }

    const writable = await handle.createWritable()
    try {
      await writable.write(exportUtil.generateFlowContent(flow, 'yaml'))
    }
    finally {
      await writable.close()
    }
  }

  return {
    activeFileName,
    canSave,
    canUseFileSystemAccess,
    openYamlFile,
    saveActiveFlow,
  }
}
